import { LanguageDetectionService } from '../language-detection.service';

describe('LanguageDetectionService', () => {
  const service = new LanguageDetectionService();

  it('defaults to English when no markers are found', () => {
    expect(service.detect('I need help with a car accident case')).toBe('en');
  });

  it('detects Spanish via keyword markers', () => {
    expect(service.detect('Hola, necesito un abogado por favor')).toBe('es');
  });

  it('detects French via keyword markers', () => {
    expect(service.detect('Bonjour, j\'ai besoin d\'un avocat')).toBe('fr');
  });

  it('detects Arabic-script languages via unicode range', () => {
    expect(service.detect('مرحبا، أحتاج محاميا')).not.toBe('en');
  });
});
