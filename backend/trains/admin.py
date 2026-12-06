from django.contrib import admin

from .models import Booking, Train, TrainAvailability, TrainClass


class TrainClassInline(admin.TabularInline):
    model = TrainClass
    extra = 0


@admin.register(Train)
class TrainAdmin(admin.ModelAdmin):
    list_display = ('train_number', 'name', 'origin', 'destination', 'departure_time')
    search_fields = ('train_number', 'name', 'origin', 'destination')
    inlines = (TrainClassInline,)


@admin.register(TrainAvailability)
class TrainAvailabilityAdmin(admin.ModelAdmin):
    list_display = ('train_class', 'journey_date', 'seats_available')
    list_filter = ('journey_date',)
    search_fields = ('train_class__train__train_number', 'train_class__train__name')


@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    list_display = ('pnr', 'user', 'passenger_name', 'availability', 'status', 'booked_at')
    list_filter = ('status', 'booked_at')
    search_fields = ('pnr', 'passenger_name', 'user__username', 'user__email')
    readonly_fields = ('pnr', 'booked_at')
