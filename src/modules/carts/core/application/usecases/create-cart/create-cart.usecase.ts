import { Injectable } from '@nestjs/common';
import { UseCase } from '../../../../../../shared/application/usecases/base.usecase';
import { AppError } from '../../../../../../shared/kernel/exceptions/app.error';
import { CartRepository } from '../../../domain/repositories/cart.repository';
import { isFailure, Result } from '../../../../../../shared/kernel/result';
import { CallerContext } from '../../../../../../shared/application/caller/caller-context';
import { ErrorFactory } from '../../../../../../shared/kernel/exceptions/error.factory';
import { Cart } from '../../../domain/entities/cart';
import { CartPresentationMapper } from '../../mappers/cart-presentation.mapper';
import { CartPresentationDTO } from '../../queries/results/cart-presentation.result';

@Injectable()
export class CreateCartUseCase extends UseCase<
  CallerContext | null,
  CartPresentationDTO,
  AppError
> {
  constructor(private readonly cartRepository: CartRepository) {
    super();
  }

  async execute(
    callerContext: CallerContext | null,
  ): Promise<Result<CartPresentationDTO, AppError>> {
    if (
      !callerContext ||
      callerContext.userId === null ||
      !callerContext.permissions.has('manage_own_cart')
    ) {
      return ErrorFactory.UseCaseError(
        'Not authorized to create a customer cart',
      );
    }

    const userId = callerContext.userId;
    const existingResult = await this.cartRepository.findByuserId(userId);
    if (existingResult.isSuccess) {
      return CartPresentationMapper.fromDomain(existingResult.value);
    }

    const cart = Cart.createUserCart(userId);
    const saveResult = await this.cartRepository.save(cart);
    if (isFailure(saveResult)) return saveResult;

    if (saveResult.value.id === null) {
      return ErrorFactory.UseCaseError(
        `Cart for user ${userId} not found after persist`,
      );
    }

    return CartPresentationMapper.fromDomain(saveResult.value);
  }
}
