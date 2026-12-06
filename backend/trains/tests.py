from datetime import time, timedelta

from django.contrib.auth.models import User
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from .models import Booking, Train, TrainAvailability, TrainClass


class BookingApiTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='passenger', password='RailYatra#2026!')
        self.other_user = User.objects.create_user(username='another', password='RailYatra#2026!')
        self.train = Train.objects.create(
            train_number='10001',
            name='Sample Express',
            origin='New Delhi',
            destination='Mumbai Central',
            departure_time=time(16, 0),
            arrival_time=time(8, 0),
            duration_minutes=960,
            operating_days=list(range(7)),
        )
        self.train_class = TrainClass.objects.create(
            train=self.train,
            code='2A',
            label='AC 2 Tier',
            fare='2500.00',
        )
        self.availability = TrainAvailability.objects.create(
            train_class=self.train_class,
            journey_date=timezone.localdate() + timedelta(days=1),
            seats_available=1,
        )

    def test_search_returns_matching_date_and_class_availability(self):
        response = self.client.get(reverse('train-search'), {
            'from': 'New Delhi',
            'to': 'Mumbai Central',
            'date': self.availability.journey_date.isoformat(),
            'class': '2A',
        })

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]['classes'][0]['id'], self.availability.pk)
        self.assertEqual(response.data[0]['classes'][0]['seats'], 1)

    def test_search_rejects_same_station_and_invalid_date(self):
        response = self.client.get(reverse('train-search'), {
            'from': 'New Delhi',
            'to': 'new delhi',
            'date': self.availability.journey_date.isoformat(),
        })
        self.assertEqual(response.status_code, 400)

        response = self.client.get(reverse('train-search'), {
            'from': 'New Delhi',
            'to': 'Mumbai Central',
            'date': 'not-a-date',
        })
        self.assertEqual(response.status_code, 400)

    def test_booking_requires_authentication(self):
        response = self.client.post(reverse('booking-list-create'), {
            'availability_id': self.availability.pk,
            'passenger_name': 'Test Passenger',
        })
        self.assertEqual(response.status_code, 401)
        self.availability.refresh_from_db()
        self.assertEqual(self.availability.seats_available, 1)

    def test_booking_decrements_inventory_and_rejects_overbooking(self):
        self.client.force_authenticate(self.user)
        payload = {
            'availability_id': self.availability.pk,
            'passenger_name': 'Test Passenger',
        }

        response = self.client.post(reverse('booking-list-create'), payload)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['status'], Booking.Status.CONFIRMED)
        self.assertEqual(response.data['fare'], '2500.00')
        self.assertEqual(self.availability.__class__.objects.get(pk=self.availability.pk).seats_available, 0)

        response = self.client.post(reverse('booking-list-create'), payload)
        self.assertEqual(response.status_code, 409)
        self.assertEqual(Booking.objects.count(), 1)

    def test_cancellation_restores_inventory_once_and_bookings_are_private(self):
        self.client.force_authenticate(self.user)
        create_response = self.client.post(reverse('booking-list-create'), {
            'availability_id': self.availability.pk,
            'passenger_name': 'Test Passenger',
        })
        booking_id = create_response.data['id']

        self.client.force_authenticate(self.other_user)
        self.assertEqual(self.client.get(reverse('booking-detail', args=(booking_id,))).status_code, 404)
        self.assertEqual(self.client.get(reverse('booking-list-create')).data, [])

        self.client.force_authenticate(self.user)
        url = reverse('booking-detail', args=(booking_id,))
        first_cancel = self.client.delete(url)
        second_cancel = self.client.delete(url)
        self.assertEqual(first_cancel.status_code, 200)
        self.assertEqual(first_cancel.data['status'], Booking.Status.CANCELLED)
        self.assertEqual(second_cancel.data['status'], Booking.Status.CANCELLED)
        self.assertEqual(
            TrainAvailability.objects.get(pk=self.availability.pk).seats_available,
            1,
        )
