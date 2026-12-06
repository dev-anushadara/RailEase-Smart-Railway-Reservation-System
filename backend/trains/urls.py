from django.urls import path

from .views import BookingDetailView, BookingListCreateView, StationListView, TrainSearchView

urlpatterns = [
    path('stations/', StationListView.as_view(), name='station-list'),
    path('trains/search/', TrainSearchView.as_view(), name='train-search'),
    path('bookings/', BookingListCreateView.as_view(), name='booking-list-create'),
    path('bookings/<int:pk>/', BookingDetailView.as_view(), name='booking-detail'),
]
