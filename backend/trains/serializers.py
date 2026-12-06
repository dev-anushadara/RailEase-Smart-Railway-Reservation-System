from django.db import transaction
from django.db.models import F
from django.utils import timezone
from rest_framework import serializers
from rest_framework.exceptions import APIException

from .models import Booking, TrainAvailability


class SeatUnavailable(APIException):
    status_code = 409
    default_detail = 'No seats are available in this class for the selected date.'
    default_code = 'seats_unavailable'


class TrainSearchSerializer(serializers.Serializer):
    origin = serializers.CharField(max_length=120, allow_blank=False)
    destination = serializers.CharField(max_length=120, allow_blank=False)
    journey_date = serializers.DateField(input_formats=('%Y-%m-%d',))
    travel_class = serializers.ChoiceField(
        choices=('1A', '2A', '3A', 'SL', 'CC'),
        required=False,
        allow_blank=True,
    )

    def validate(self, attrs):
        if attrs['origin'].strip().casefold() == attrs['destination'].strip().casefold():
            raise serializers.ValidationError({'destination': 'Choose a destination different from the departure station.'})
        if attrs['journey_date'] < timezone.localdate():
            raise serializers.ValidationError({'journey_date': 'Journey date cannot be in the past.'})
        attrs['origin'] = attrs['origin'].strip()
        attrs['destination'] = attrs['destination'].strip()
        attrs['travel_class'] = attrs.get('travel_class', '').strip().upper()
        return attrs


class BookingSerializer(serializers.ModelSerializer):
    journey_date = serializers.DateField(source='availability.journey_date', read_only=True)
    train_number = serializers.CharField(source='availability.train_class.train.train_number', read_only=True)
    train_name = serializers.CharField(source='availability.train_class.train.name', read_only=True)
    origin = serializers.CharField(source='availability.train_class.train.origin', read_only=True)
    destination = serializers.CharField(source='availability.train_class.train.destination', read_only=True)
    departure_time = serializers.TimeField(source='availability.train_class.train.departure_time', format='%H:%M', read_only=True)
    arrival_time = serializers.TimeField(source='availability.train_class.train.arrival_time', format='%H:%M', read_only=True)
    class_code = serializers.CharField(source='availability.train_class.code', read_only=True)
    class_label = serializers.CharField(source='availability.train_class.label', read_only=True)

    class Meta:
        model = Booking
        fields = (
            'id',
            'pnr',
            'status',
            'passenger_name',
            'journey_date',
            'train_number',
            'train_name',
            'origin',
            'destination',
            'departure_time',
            'arrival_time',
            'class_code',
            'class_label',
            'fare',
            'booked_at',
        )
        read_only_fields = fields


class BookingCreateSerializer(serializers.Serializer):
    availability_id = serializers.IntegerField(min_value=1)
    passenger_name = serializers.CharField(max_length=120, trim_whitespace=True)

    def validate_passenger_name(self, value):
        if not value.strip():
            raise serializers.ValidationError('Passenger name is required.')
        return value.strip()

    @transaction.atomic
    def create(self, validated_data):
        try:
            availability = (
                TrainAvailability.objects.select_related('train_class')
                .get(pk=validated_data['availability_id'])
            )
        except TrainAvailability.DoesNotExist as exc:
            raise serializers.ValidationError({'availability_id': 'This train option is no longer available.'}) from exc

        if availability.journey_date < timezone.localdate():
            raise serializers.ValidationError({'availability_id': 'Journey date cannot be in the past.'})

        updated = TrainAvailability.objects.filter(
            pk=availability.pk,
            seats_available__gt=0,
        ).update(seats_available=F('seats_available') - 1)
        if not updated:
            raise SeatUnavailable()

        return Booking.objects.create(
            user=self.context['request'].user,
            availability=availability,
            passenger_name=validated_data['passenger_name'],
            fare=availability.train_class.fare,
        )
