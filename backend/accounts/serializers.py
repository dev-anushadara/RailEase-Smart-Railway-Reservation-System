import re
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.exceptions import InvalidToken
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer, TokenRefreshSerializer
from .models import UserProfile


def serialize_user_summary(user: User) -> dict:
    """Return a safe, consistent user payload for auth and profile endpoints."""
    profile = getattr(user, 'profile', None)
    full_name = f'{user.first_name} {user.last_name}'.strip() or user.username
    return {
        'id': user.id,
        'username': user.username,
        'email': user.email,
        'first_name': user.first_name,
        'last_name': user.last_name,
        'full_name': full_name,
        'is_staff': user.is_staff,
        'is_superuser': user.is_superuser,
        'phone_number': profile.phone_number if profile else '',
    }


class RegisterSerializer(serializers.Serializer):
    username = serializers.CharField(min_length=3, max_length=150)
    email = serializers.EmailField()
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True, default='')
    phone_number = serializers.CharField(max_length=15, required=False, allow_blank=True, default='')
    password = serializers.CharField(write_only=True, min_length=8)
    confirm_password = serializers.CharField(write_only=True)

    def validate_username(self, value):
        cleaned = value.strip()
        if not re.match(r'^[\w.@+-]+$', cleaned):
            raise serializers.ValidationError('Username may only contain letters, numbers, and @/./+/-/_.')
        if User.objects.filter(username__iexact=cleaned).exists():
            raise serializers.ValidationError('This username is already taken.')
        return cleaned

    def validate_email(self, value):
        cleaned = value.strip().lower()
        if User.objects.filter(email__iexact=cleaned).exists():
            raise serializers.ValidationError('An account with this email already exists.')
        return cleaned

    def validate_phone_number(self, value):
        cleaned = value.strip()
        if cleaned and not re.match(r'^\+?[0-9]{10,15}$', cleaned):
            raise serializers.ValidationError('Enter a valid phone number (10 to 15 digits).')
        return cleaned

    def validate(self, attrs):
        if attrs['password'] != attrs['confirm_password']:
            raise serializers.ValidationError({'confirm_password': 'Passwords do not match.'})
        validate_password(attrs['password'])
        return attrs

    def create(self, validated_data):
        phone_number = validated_data.pop('phone_number', '')
        validated_data.pop('confirm_password')
        password = validated_data.pop('password')

        with transaction.atomic():
            user = User.objects.create_user(
                username=validated_data['username'],
                email=validated_data['email'],
                first_name=validated_data['first_name'].strip(),
                last_name=validated_data.get('last_name', '').strip(),
                password=password,
            )
            UserProfile.objects.create(
                user=user,
                phone_number=phone_number or None,
            )
        return user


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Allow login with either username or email and include user metadata."""

    def validate(self, attrs):
        identifier = attrs.get(self.username_field, '').strip()
        if '@' in identifier:
            matched_user = User.objects.filter(email__iexact=identifier).first()
            if matched_user:
                attrs[self.username_field] = matched_user.username

        data = super().validate(attrs)
        data['user'] = serialize_user_summary(self.user)
        return data


class SafeTokenRefreshSerializer(TokenRefreshSerializer):
    """Return an auth error instead of a server error for deleted accounts."""

    def validate(self, attrs):
        try:
            return super().validate(attrs)
        except User.DoesNotExist as exc:
            raise InvalidToken('The account associated with this token no longer exists.') from exc


class UserProfileSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    email = serializers.EmailField(source='user.email', read_only=True)
    first_name = serializers.CharField(source='user.first_name', max_length=150, required=False)
    last_name = serializers.CharField(source='user.last_name', max_length=150, required=False, allow_blank=True)
    is_staff = serializers.BooleanField(source='user.is_staff', read_only=True)
    is_superuser = serializers.BooleanField(source='user.is_superuser', read_only=True)

    class Meta:
        model = UserProfile
        fields = (
            'username',
            'email',
            'first_name',
            'last_name',
            'is_staff',
            'is_superuser',
            'phone_number',
            'date_of_birth',
            'gender',
            'address',
            'city',
            'state',
            'pincode',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('created_at', 'updated_at')

    def validate_phone_number(self, value):
        if value:
            cleaned = value.strip()
            if not re.match(r'^\+?[0-9]{10,15}$', cleaned):
                raise serializers.ValidationError('Enter a valid phone number (10 to 15 digits).')
            return cleaned
        return value

    def update(self, instance, validated_data):
        user_data = validated_data.pop('user', {})
        if user_data:
            for attr, val in user_data.items():
                setattr(instance.user, attr, val.strip() if isinstance(val, str) else val)
            instance.user.save()
        return super().update(instance, validated_data)
