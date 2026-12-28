import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getSignInErrorMessage, isSilentSignInError } from './authErrors';

describe('getSignInErrorMessage', () => {
  it('ignores sign-in windows the user closed', () => {
    assert.equal(getSignInErrorMessage('auth/popup-closed-by-user'), null);
    assert.equal(getSignInErrorMessage('auth/cancelled-popup-request'), null);
    assert.equal(isSilentSignInError('auth/popup-closed-by-user'), true);
  });

  it('explains an unauthorized domain with the fix', () => {
    const msg = getSignInErrorMessage('auth/unauthorized-domain');
    assert.ok(msg && msg.includes('localhost'));
    const previewMsg = getSignInErrorMessage(
      'auth/unauthorized-domain',
      'syncboard.example.run.app'
    );
    assert.ok(previewMsg && previewMsg.includes('syncboard.example.run.app'));
    assert.ok(previewMsg && previewMsg.includes('localhost'));
  });

  it('explains a blocked popup', () => {
    assert.ok(getSignInErrorMessage('auth/popup-blocked')?.includes('pop-ups'));
  });

  it('includes unknown codes so they can be reported', () => {
    assert.ok(getSignInErrorMessage('auth/some-new-code')?.includes('auth/some-new-code'));
    assert.ok(getSignInErrorMessage('')?.startsWith('Google sign-in could not be completed.'));
  });
});
