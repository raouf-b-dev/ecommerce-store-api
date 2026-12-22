import { Result } from '../../kernel/result';
import { AppError } from '../../kernel/exceptions/app.error';

export abstract class UseCase<I, O, E extends AppError> {
  abstract execute(input: I): Promise<Result<O, E>>;
}
