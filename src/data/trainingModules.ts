import { TRAINING_MODULES_LEVEL_1_2 } from './trainingModulesLevel1_2';
import { TRAINING_MODULES_LEVEL_3 } from './trainingModulesLevel3';
import { TRAINING_MODULES_LEVEL_4_5 } from './trainingModulesLevel4_5';
import { TrainingModule } from '../types/training';

export const TRAINING_MODULES: TrainingModule[] = [
  ...TRAINING_MODULES_LEVEL_1_2,
  ...TRAINING_MODULES_LEVEL_3,
  ...TRAINING_MODULES_LEVEL_4_5
];
