import test from 'node:test';
import assert from 'node:assert/strict';
import { phoneNumbersFrom, isOurNumber } from '../lib/telnyx.mjs';

test('Several dial-in numbers: Israel and US, old single number still works', () => {
  const list = phoneNumbersFrom({ TELNYX_PHONE_NUMBERS: 'IL:+972 55-000-0001, US:+18885550002', TELNYX_PHONE_NUMBER: '+972550000001' });
  assert.deepEqual(list.map(n => n.country), ['IL', 'US']);
  assert.equal(isOurNumber(list, '+18885550002'), true);
  assert.equal(isOurNumber(list, '+972550000001'), true);
  assert.equal(isOurNumber(list, '+15555555555'), false);
  assert.deepEqual(phoneNumbersFrom({ TELNYX_PHONE_NUMBER: '+18885550002' }), [{ country: 'US', number: '+18885550002' }]);
  assert.deepEqual(phoneNumbersFrom({}), []);
});
