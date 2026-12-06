from django.contrib.auth.models import User
from django.urls import reverse
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken


class TokenRefreshTests(APITestCase):
    def test_refresh_for_deleted_user_returns_unauthorized(self):
        user = User.objects.create_user(username='removed-passenger', password='RailYatra#2026!')
        refresh_token = str(RefreshToken.for_user(user))
        user.delete()

        response = self.client.post(reverse('auth-token-refresh'), {'refresh': refresh_token})

        self.assertEqual(response.status_code, 401)
        self.assertIn('detail', response.data)
