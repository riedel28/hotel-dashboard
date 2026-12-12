import { describe, expect, it } from 'vitest';

import { redactUrl } from './analytics';

describe('redactUrl', () => {
  it.each([
    [
      'https://app.test/auth/reset-password?token=secret',
      'https://app.test/auth/reset-password'
    ],
    [
      'https://app.test/auth/login?redirect=%2Freservations%2F1#top',
      'https://app.test/auth/login'
    ],
    [
      'https://app.test/reservations/123?page=2',
      'https://app.test/reservations/[id]'
    ],
    [
      'https://app.test/admin/properties/3F2504E0-4f89-41d3-9a0c-0305e82c3301/',
      'https://app.test/admin/properties/[id]/'
    ],
    ['https://app.test/guest-abc', 'https://app.test/guest-abc'],
    ['https://app.test/', 'https://app.test/']
  ])('turns %s into %s', (url, expected) => {
    expect(redactUrl(url)).toBe(expected);
  });
});
