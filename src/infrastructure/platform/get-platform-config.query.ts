import { Injectable } from '@nestjs/common';
import { EnvConfigService } from '../../config/env-config.service';
import { Currency } from '../../shared/kernel/value-objects/currency';
import { Result } from '../../shared/kernel/result';
import { DomainError } from '../../shared/kernel/exceptions/domain.error';
import { PlatformConfigResponseDto } from './dto/platform-config-response.dto';

@Injectable()
export class GetPlatformConfigQuery {
  constructor(private readonly envConfig: EnvConfigService) {}

  execute(): Result<PlatformConfigResponseDto, DomainError> {
    const currencyResult = Currency.create(
      this.envConfig.store.defaultCurrency,
    );
    if (currencyResult.isFailure) {
      return currencyResult;
    }
    const currency = currencyResult.value;
    return Result.success({
      defaultCurrency: currency.code,
      defaultCurrencyExponent: currency.exponent,
      supportedCurrencies: this.envConfig.store.supportedCurrencies,
    });
  }
}
