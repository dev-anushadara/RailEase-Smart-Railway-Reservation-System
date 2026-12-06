from django.db import transaction
from django.db.models import F, Prefetch
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Booking, Train, TrainAvailability, TrainClass
from .serializers import BookingCreateSerializer, BookingSerializer, TrainSearchSerializer


DAY_NAMES = ('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun')


def format_duration(minutes):
    hours, remainder = divmod(minutes, 60)
    return f'{hours}h {remainder:02d}m'


class StationListView(APIView):
    permission_classes = (permissions.AllowAny,)

    def get(self, request):
        routes = Train.objects.values_list('origin', 'destination')
        stations = sorted({station for origin, destination in routes for station in (origin, destination)})
        return Response(stations)


class TrainSearchView(APIView):
    permission_classes = (permissions.AllowAny,)

    def get(self, request):
        params = TrainSearchSerializer(data={
            'origin': request.query_params.get('from', ''),
            'destination': request.query_params.get('to', ''),
            'journey_date': request.query_params.get('date', ''),
            'travel_class': request.query_params.get('class', ''),
        })
        params.is_valid(raise_exception=True)
        search = params.validated_data

        availability = TrainAvailability.objects.filter(journey_date=search['journey_date'])
        if search['travel_class']:
            availability = availability.filter(train_class__code=search['travel_class'])

        class_queryset = TrainClass.objects.prefetch_related(
            Prefetch('availability', queryset=availability)
        )
        trains = Train.objects.filter(
            origin__iexact=search['origin'],
            destination__iexact=search['destination'],
        ).prefetch_related(
            Prefetch('classes', queryset=class_queryset)
        )

        results = []
        for train in trains:
            class_results = []
            for train_class in train.classes.all():
                options = train_class.availability.all()
                if not options:
                    continue
                option = options[0]
                class_results.append({
                    'id': option.pk,
                    'code': train_class.code,
                    'name': train_class.code,
                    'label': train_class.label,
                    'fare': train_class.fare,
                    'seats': option.seats_available,
                })
            if not class_results:
                continue
            days = train.operating_days
            results.append({
                'number': train.train_number,
                'name': train.name,
                'from': train.origin,
                'to': train.destination,
                'depart': train.departure_time.strftime('%H:%M'),
                'arrive': train.arrival_time.strftime('%H:%M'),
                'duration': format_duration(train.duration_minutes),
                'duration_minutes': train.duration_minutes,
                'days': 'Runs daily' if len(days) == 7 else ', '.join(DAY_NAMES[day] for day in days),
                'rating': str(train.rating),
                'classes': class_results,
            })
        results.sort(key=lambda train: (train['depart'], train['number']))
        return Response(results)


class BookingListCreateView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request):
        bookings = Booking.objects.filter(user=request.user).select_related(
            'availability__train_class__train'
        )
        return Response(BookingSerializer(bookings, many=True).data)

    def post(self, request):
        serializer = BookingCreateSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        booking = serializer.save()
        return Response(BookingSerializer(booking).data, status=status.HTTP_201_CREATED)


class BookingDetailView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    def get_booking(self, request, pk):
        return Booking.objects.select_related(
            'availability__train_class__train'
        ).get(pk=pk, user=request.user)

    def get(self, request, pk):
        try:
            booking = self.get_booking(request, pk)
        except Booking.DoesNotExist:
            return Response({'detail': 'Booking not found.'}, status=status.HTTP_404_NOT_FOUND)
        return Response(BookingSerializer(booking).data)

    def delete(self, request, pk):
        try:
            booking = self.get_booking(request, pk)
        except Booking.DoesNotExist:
            return Response({'detail': 'Booking not found.'}, status=status.HTTP_404_NOT_FOUND)

        if booking.status == Booking.Status.CONFIRMED:
            with transaction.atomic():
                cancelled = Booking.objects.filter(
                    pk=booking.pk,
                    user=request.user,
                    status=Booking.Status.CONFIRMED,
                ).update(status=Booking.Status.CANCELLED)
                if cancelled:
                    TrainAvailability.objects.filter(pk=booking.availability_id).update(
                        seats_available=F('seats_available') + 1
                    )

        booking.refresh_from_db()
        return Response(BookingSerializer(booking).data)
