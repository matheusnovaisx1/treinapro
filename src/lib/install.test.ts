import { describe, expect, it } from 'vitest';
import { installGuide } from './install';

const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const android = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko)';
const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)';

describe('installGuide', () => {
  it.each([
    ['Safari do iOS 27', `${iphone} Version/27.1 Mobile/15E148 Safari/604.1`, 5, 'safari-27'],
    ['Safari do iOS 26', `${iphone} Version/26.2 Mobile/15E148 Safari/604.1`, 5, 'safari-26'],
    ['Safari antigo', `${iphone} Version/17.5 Mobile/15E148 Safari/604.1`, 5, 'safari'],
    ['iPad', `${mac} Version/26.0 Safari/605.1.15`, 5, 'safari-26'],
    ['Chrome no iPhone', `${iphone} CriOS/140.0.0.0 Mobile/15E148 Safari/604.1`, 5, 'ios-outro'],
    ['Instagram no iPhone', `${iphone} Mobile/15E148 Instagram 400.0.0.0`, 5, 'ios-outro'],
    ['Chrome no Android', `${android} Chrome/140.0.0.0 Mobile Safari/537.36`, 5, 'chrome'],
    ['Samsung', `${android} SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36`, 5, 'samsung'],
    [
      'Instagram no Android',
      'Mozilla/5.0 (Linux; Android 15; SM-S911B; wv) AppleWebKit/537.36 Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36 Instagram 400.0',
      5,
      'android-outro',
    ],
    ['Firefox no Android', 'Mozilla/5.0 (Android 15; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0', 5, 'android-outro'],
    ['Mac', `${mac} Version/26.0 Safari/605.1.15`, 0, 'computador'],
  ])('%s', (_, userAgent, touchPoints, guide) => {
    expect(installGuide(userAgent, touchPoints)).toBe(guide);
  });
});
