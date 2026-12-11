import {
  LIFETIME_APP_TRIAL_DAYS,
  canStartLifetimeAppTrial,
  isLifetimeAppTrialActiveNow,
  startLifetimeAppTrial,
} from '../lib/lifetimeTrial';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
}));

const SecureStore = jest.requireMock('expo-secure-store');

describe('lifetime app trial', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    SecureStore.getItemAsync.mockResolvedValue(null);
    SecureStore.setItemAsync.mockResolvedValue(undefined);
  });

  it('starts only once', async () => {
    expect(await canStartLifetimeAppTrial()).toBe(true);
    await startLifetimeAppTrial();
    expect(SecureStore.setItemAsync).toHaveBeenCalledTimes(1);
    const start = Date.now();
    SecureStore.getItemAsync.mockResolvedValue(String(start));
    expect(await canStartLifetimeAppTrial()).toBe(false);
    expect(await isLifetimeAppTrialActiveNow()).toBe(true);
    expect(LIFETIME_APP_TRIAL_DAYS).toBe(7);
  });
});