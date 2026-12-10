import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface DeepLTranslationResponse {
  translations?: Array<{ text?: string }>;
}

@Injectable()
export class TranslationService {
  private readonly logger = new Logger(TranslationService.name);

  constructor(private readonly configService: ConfigService) {}

  async englishToArabic(text: string): Promise<string> {
    const trimmedText = text.trim();
    if (!trimmedText) return '';

    const authKey = this.configService.get<string>('DEEPL_AUTH_KEY');
    if (!authKey) {
      throw new ServiceUnavailableException(
        'Automatic translation is not configured. Set DEEPL_AUTH_KEY in backend/.env.',
      );
    }

    let response: Response;
    try {
      response = await fetch('https://api-free.deepl.com/v2/translate', {
        method: 'POST',
        headers: {
          Authorization: `DeepL-Auth-Key ${authKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: [trimmedText],
          source_lang: 'EN',
          target_lang: 'AR',
        }),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (error) {
      this.logger.warn(
        `DeepL translation request failed: ${error instanceof Error ? error.name : 'unknown error'}`,
      );
      throw new ServiceUnavailableException(
        'Automatic translation is unavailable. Please try again later.',
      );
    }

    const traceId = response.headers.get('x-trace-id');
    if (!response.ok) {
      this.logger.warn(
        `DeepL returned HTTP ${response.status}${traceId ? ` (trace ${traceId})` : ''}.`,
      );
      throw new ServiceUnavailableException(
        response.status === 456
          ? 'The translation service quota has been reached.'
          : 'Automatic translation failed. Please try again later.',
      );
    }

    let result: DeepLTranslationResponse;
    try {
      result = (await response.json()) as DeepLTranslationResponse;
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      this.logger.warn(
        `DeepL returned an invalid response${traceId ? ` (trace ${traceId})` : ''}.`,
      );
      throw new ServiceUnavailableException(
        'Automatic translation returned an invalid response.',
      );
    }

    const translation = result.translations?.[0]?.text?.trim();
    if (!translation) {
      this.logger.warn(
        `DeepL returned no translation${traceId ? ` (trace ${traceId})` : ''}.`,
      );
      throw new ServiceUnavailableException(
        'Automatic translation returned no translated text.',
      );
    }
    return translation;
  }
}
