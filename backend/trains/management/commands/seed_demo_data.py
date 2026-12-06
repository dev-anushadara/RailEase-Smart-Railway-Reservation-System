from datetime import time, timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from trains.models import Train, TrainAvailability, TrainClass


TRAIN_DATA = (
    {
        'train_number': '12952', 'name': 'Mumbai Rajdhani', 'origin': 'New Delhi',
        'destination': 'Mumbai Central', 'departure_time': time(16, 55),
        'arrival_time': time(8, 35), 'duration_minutes': 940, 'rating': '4.8',
        'operating_days': list(range(7)),
        'classes': [('1A', 'AC First Class', '4755.00', 8), ('2A', 'AC 2 Tier', '2820.00', 24), ('3A', 'AC 3 Tier', '1960.00', 41)],
    },
    {
        'train_number': '12954', 'name': 'August Kranti Rajdhani', 'origin': 'New Delhi',
        'destination': 'Mumbai Central', 'departure_time': time(17, 10),
        'arrival_time': time(10, 5), 'duration_minutes': 1015, 'rating': '4.7',
        'operating_days': list(range(7)),
        'classes': [('1A', 'AC First Class', '4590.00', 4), ('2A', 'AC 2 Tier', '2680.00', 18), ('3A', 'AC 3 Tier', '1835.00', 36)],
    },
    {
        'train_number': '12910', 'name': 'Garib Rath Express', 'origin': 'New Delhi',
        'destination': 'Mumbai Central', 'departure_time': time(15, 35),
        'arrival_time': time(9, 40), 'duration_minutes': 1085, 'rating': '4.4',
        'operating_days': [0, 2, 4, 6],
        'classes': [('3A', 'AC 3 Tier', '1320.00', 12), ('CC', 'AC Chair Car', '980.00', 27)],
    },
    {
        'train_number': '12302', 'name': 'Howrah Rajdhani', 'origin': 'New Delhi',
        'destination': 'Howrah Junction', 'departure_time': time(16, 50),
        'arrival_time': time(9, 55), 'duration_minutes': 1025, 'rating': '4.8',
        'operating_days': list(range(7)),
        'classes': [('1A', 'AC First Class', '4680.00', 6), ('2A', 'AC 2 Tier', '2750.00', 22), ('3A', 'AC 3 Tier', '1890.00', 35)],
    },
    {
        'train_number': '12622', 'name': 'Tamil Nadu Express', 'origin': 'New Delhi',
        'destination': 'Chennai Central', 'departure_time': time(22, 30),
        'arrival_time': time(7, 15), 'duration_minutes': 1965, 'rating': '4.5',
        'operating_days': list(range(7)),
        'classes': [('2A', 'AC 2 Tier', '3120.00', 14), ('3A', 'AC 3 Tier', '2160.00', 29), ('SL', 'Sleeper Class', '785.00', 58)],
    },
    {
        'train_number': '12957', 'name': 'Swarn Jayanti Rajdhani', 'origin': 'Mumbai Central',
        'destination': 'New Delhi', 'departure_time': time(17, 0),
        'arrival_time': time(8, 35), 'duration_minutes': 935, 'rating': '4.7',
        'operating_days': list(range(7)),
        'classes': [('1A', 'AC First Class', '4755.00', 8), ('2A', 'AC 2 Tier', '2820.00', 24), ('3A', 'AC 3 Tier', '1960.00', 41)],
    },
)


class Command(BaseCommand):
    help = 'Create sample trains and seat availability for the next 90 days.'

    def handle(self, *args, **options):
        created_trains = 0
        created_classes = 0
        created_availability = 0
        first_day = timezone.localdate()

        for data in TRAIN_DATA:
            class_data = data['classes']
            train_data = {key: value for key, value in data.items() if key != 'classes'}
            train, was_created = Train.objects.update_or_create(
                train_number=train_data['train_number'],
                defaults=train_data,
            )
            created_trains += int(was_created)

            for code, label, fare, seats in class_data:
                train_class, was_created = TrainClass.objects.update_or_create(
                    train=train,
                    code=code,
                    defaults={'label': label, 'fare': fare},
                )
                created_classes += int(was_created)

                for day_offset in range(90):
                    journey_date = first_day + timedelta(days=day_offset)
                    if journey_date.weekday() not in train.operating_days:
                        continue
                    _, was_created = TrainAvailability.objects.get_or_create(
                        train_class=train_class,
                        journey_date=journey_date,
                        defaults={'seats_available': seats},
                    )
                    created_availability += int(was_created)

        self.stdout.write(self.style.SUCCESS(
            f'Sample data ready: {created_trains} trains, {created_classes} classes, '
            f'{created_availability} date/class availability records added.'
        ))
