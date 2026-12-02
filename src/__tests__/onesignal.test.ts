import { OneSignal } from 'react-native-onesignal';
import { extraOneSignalAppId, initOneSignal, resolveOneSignalAppId, startOneSignal } from '../onesignal';

jest.mock('react-native-onesignal', () => ({
  OneSignal: {
    initialize: jest.fn(),
    Debug: { setLogLevel: jest.fn() },
  },
  LogLevel: { Verbose: 6 },
}));

const initialize = OneSignal.initialize as jest.Mock;

describe('resolveOneSignalAppId', () => {
  it('no-ops when the id is missing, blank, or PENDING', () => {
    expect(resolveOneSignalAppId(undefined, undefined)).toBeNull();
    expect(resolveOneSignalAppId('', '   ')).toBeNull();
    expect(resolveOneSignalAppId('PENDING', 'real-id')).toBeNull();
    expect(resolveOneSignalAppId(' pending ', null)).toBeNull();
    expect(resolveOneSignalAppId(undefined, 'Pending')).toBeNull();
  });

  it('prefers the env id and otherwise uses config extra', () => {
    expect(resolveOneSignalAppId(' env-id ', 'extra-id')).toBe('env-id');
    expect(resolveOneSignalAppId('', ' extra-id ')).toBe('extra-id');
  });
});

describe('extraOneSignalAppId', () => {
  it('reads only a string oneSignalAppId', () => {
    expect(extraOneSignalAppId({ oneSignalAppId: 'abc' })).toBe('abc');
    expect(extraOneSignalAppId({ oneSignalAppId: 12 })).toBeNull();
    expect(extraOneSignalAppId(null)).toBeNull();
    expect(extraOneSignalAppId({})).toBeNull();
  });
});

describe('startOneSignal', () => {
  beforeEach(() => initialize.mockClear());

  it('does not initialize for a placeholder id', () => {
    expect(startOneSignal(null)).toBe(false);
    expect(startOneSignal('PENDING')).toBe(false);
    expect(initialize).not.toHaveBeenCalled();
  });

  it('initializes with a real app id', () => {
    expect(startOneSignal(' 6b7c8d9e-0000-4000-8000-000000000001 ')).toBe(true);
    expect(initialize).toHaveBeenCalledWith('6b7c8d9e-0000-4000-8000-000000000001');
  });
});

describe('initOneSignal', () => {
  const env = process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID;

  afterEach(() => {
    if (env === undefined) delete process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID;
    else process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID = env;
  });

  it('stays idle while the public id is still PENDING', () => {
    process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID = 'PENDING';
    initialize.mockClear();
    expect(initOneSignal()).toBe(false);
    expect(initialize).not.toHaveBeenCalled();
  });
});
