import secrets

from django.conf import settings
from django.db import models


def generate_pnr():
    return str(secrets.randbelow(9_000_000_000) + 1_000_000_000)


class Train(models.Model):
    train_number = models.CharField(max_length=10, unique=True)
    name = models.CharField(max_length=120)
    origin = models.CharField(max_length=120)
    destination = models.CharField(max_length=120)
    departure_time = models.TimeField()
    arrival_time = models.TimeField()
    duration_minutes = models.PositiveSmallIntegerField()
    operating_days = models.JSONField(default=list)
    rating = models.DecimalField(max_digits=2, decimal_places=1, default=4.5)

    class Meta:
        ordering = ('departure_time', 'train_number')

    def __str__(self):
        return f'{self.train_number} {self.name}'


class TrainClass(models.Model):
    train = models.ForeignKey(Train, on_delete=models.CASCADE, related_name='classes')
    code = models.CharField(max_length=2)
    label = models.CharField(max_length=80)
    fare = models.DecimalField(max_digits=8, decimal_places=2)

    class Meta:
        ordering = ('fare',)
        constraints = [
            models.UniqueConstraint(fields=('train', 'code'), name='unique_train_class_code'),
            models.CheckConstraint(condition=models.Q(fare__gte=0), name='train_class_fare_nonnegative'),
        ]

    def __str__(self):
        return f'{self.train.train_number} {self.code}'


class TrainAvailability(models.Model):
    train_class = models.ForeignKey(TrainClass, on_delete=models.CASCADE, related_name='availability')
    journey_date = models.DateField()
    seats_available = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ('journey_date',)
        constraints = [
            models.UniqueConstraint(
                fields=('train_class', 'journey_date'),
                name='unique_train_class_journey_date',
            ),
        ]

    def __str__(self):
        return f'{self.train_class} on {self.journey_date}'


class Booking(models.Model):
    class Status(models.TextChoices):
        CONFIRMED = 'confirmed', 'Confirmed'
        CANCELLED = 'cancelled', 'Cancelled'

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='train_bookings')
    availability = models.ForeignKey(TrainAvailability, on_delete=models.PROTECT, related_name='bookings')
    pnr = models.CharField(max_length=10, unique=True, default=generate_pnr)
    passenger_name = models.CharField(max_length=120)
    fare = models.DecimalField(max_digits=8, decimal_places=2)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.CONFIRMED)
    booked_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ('-booked_at',)

    def __str__(self):
        return f'{self.pnr} — {self.passenger_name}'
