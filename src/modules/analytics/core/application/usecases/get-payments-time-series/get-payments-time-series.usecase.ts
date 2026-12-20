import { Injectable } from '@nestjs/common';
import { UseCase } from '../../../../../../shared/application/usecases/base.usecase';
import { Result } from '../../../../../../shared/kernel/result';
import { UseCaseError } from '../../../../../../shared/kernel/exceptions/usecase.error';
import { AnalyticsQueryService } from '../../ports/analytics-query.service';
import { PaymentsTimeSeriesQuery } from '../../queries/payments-time-series.query';
import { PaymentsTimeSeriesResult } from '../../queries/results/payments-time-series.result';

@Injectable()
export class GetPaymentsTimeSeriesUseCase implements UseCase<
  PaymentsTimeSeriesQuery,
  PaymentsTimeSeriesResult,
  UseCaseError
> {
  constructor(private readonly analyticsQueryService: AnalyticsQueryService) {}

  async execute(
    query: PaymentsTimeSeriesQuery,
  ): Promise<Result<PaymentsTimeSeriesResult, UseCaseError>> {
    const result =
      await this.analyticsQueryService.getPaymentsTimeSeries(query);
    if (result.isFailure) {
      return result;
    }
    return Result.success(result.value);
  }
}
