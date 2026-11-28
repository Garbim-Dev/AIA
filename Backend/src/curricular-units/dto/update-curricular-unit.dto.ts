import { PartialType } from '@nestjs/mapped-types';
import { CreateCurricularUnitDto } from './create-curricular-unit.dto';

export class UpdateCurricularUnitDto extends PartialType(
  CreateCurricularUnitDto,
) {}