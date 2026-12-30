import 'package:flutter/material.dart';

import '../../../core/network/session_bridge.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/color_utils.dart';
import '../../../core/utils/json.dart';

class AppUser {
  const AppUser({required this.id, required this.name, required this.role, this.email, this.phone, this.roleLabel});

  factory AppUser.fromJson(Map<String, dynamic> json) => AppUser(
    id: requireId(json, 'User'),
    name: readString(json['name']) ?? 'Rider',
    role: readString(json['role']) ?? 'rider',
    email: readString(json['email']),
    phone: readString(json['phone']),
    roleLabel: readString(json['role_label']),
  );

  final int id;
  final String name;
  final String role;
  final String? email;
  final String? phone;
  final String? roleLabel;

  Map<String, dynamic> toJson() => {
    'id': id,
    'name': name,
    'role': role,
    'email': email,
    'phone': phone,
    'role_label': roleLabel,
  };
}

/// Tenant branding and settings from `GET /api/me` (or the login response).
class Tenant {
  const Tenant({
    required this.id,
    required this.name,
    required this.slug,
    required this.currency,
    this.primaryColorHex,
    this.logoUrl,
    this.plan,
    this.subscriptionStatus,
    this.timezone,
  });

  factory Tenant.fromJson(Map<String, dynamic> json) {
    final branding = readMap(json['branding']);

    return Tenant(
      id: requireId(json, 'Tenant'),
      name: readString(json['name']) ?? 'Tenant',
      slug: readString(json['slug']) ?? '',
      currency: readString(json['currency']) ?? 'USD',
      // The API nests branding; accept a flat primary_color / logo_url too.
      primaryColorHex: readString(branding['primary_color'] ?? json['primary_color']),
      logoUrl: readString(branding['logo_url'] ?? json['logo_url']),
      plan: readString(json['plan']),
      subscriptionStatus: readString(json['subscription_status']),
      timezone: readString(json['timezone']),
    );
  }

  final int id;
  final String name;
  final String slug;
  final String currency;
  final String? primaryColorHex;
  final String? logoUrl;
  final String? plan;
  final String? subscriptionStatus;
  final String? timezone;

  Color get primaryColor => parseHexColor(primaryColorHex) ?? platformBrand;

  Map<String, dynamic> toJson() => {
    'id': id,
    'name': name,
    'slug': slug,
    'currency': currency,
    'branding': {'primary_color': primaryColorHex, 'logo_url': logoUrl},
    'plan': plan,
    'subscription_status': subscriptionStatus,
    'timezone': timezone,
  };
}

class Session {
  const Session({required this.token, required this.user, required this.tenant, this.expiresAt});

  factory Session.fromJson(Map<String, dynamic> json) => Session(
    token: readString(json['token']) ?? (throw const FormatException('Session is missing its token')),
    expiresAt: readDate(json['expires_at']),
    user: AppUser.fromJson(readMap(json['user'])),
    tenant: Tenant.fromJson(readMap(json['tenant'])),
  );

  final String token;
  final DateTime? expiresAt;
  final AppUser user;
  final Tenant tenant;

  bool get isExpired => expiresAt != null && DateTime.now().isAfter(expiresAt!);

  Credentials get credentials => Credentials(token: token, tenantSlug: tenant.slug);

  Session copyWith({AppUser? user, Tenant? tenant}) =>
      Session(token: token, expiresAt: expiresAt, user: user ?? this.user, tenant: tenant ?? this.tenant);

  Map<String, dynamic> toJson() => {
    'token': token,
    'expires_at': expiresAt?.toIso8601String(),
    'user': user.toJson(),
    'tenant': tenant.toJson(),
  };
}
