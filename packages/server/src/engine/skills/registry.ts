import type { SkillMeta } from '@sgs/shared';
import type { SkillDefinition } from './types.js';
import { WEI_SKILLS } from './definitions/wei.js';
import { SHU_SKILLS } from './definitions/shu.js';
import { WU_SKILLS } from './definitions/wu.js';
import { QUN_SKILLS } from './definitions/qun.js';
import { STD_EXTRA_SKILLS } from './definitions/stdExtra.js';
import { JX_WEI_SHU_SKILLS } from './definitions/jxWeiShu.js';
import { JX_WU_QUN_SKILLS } from './definitions/jxWuQun.js';
import { LORDS_WU_WEI_SKILLS } from './definitions/lordsWuWei.js';
import { LORDS_QUN_SKILLS } from './definitions/lordsQun.js';
import { EXP_SHU1_SKILLS } from './definitions/expShu1.js';
import { EXP_SHU2_SKILLS } from './definitions/expShu2.js';
import { EXP_SHU3_SKILLS } from './definitions/expShu3.js';
import { EXP_WEI1_SKILLS } from './definitions/expWei1.js';
import { EXP_WEI2_SKILLS } from './definitions/expWei2.js';
import { EXP_WU1_SKILLS } from './definitions/expWu1.js';
import { EXP_WU1B_SKILLS } from './definitions/expWu1b.js';
import { EXP_WU2_SKILLS } from './definitions/expWu2.js';
import { EXP_WU3_SKILLS } from './definitions/expWu3.js';
import { EXP_QUN1_SKILLS } from './definitions/expQun1.js';
import { EXP_QUN2_SKILLS } from './definitions/expQun2.js';
import { EXP_QUN2B_SKILLS } from './definitions/expQun2b.js';
import { EXP_QUN3_SKILLS } from './definitions/expQun3.js';
import { EXP_YUJI_SKILLS } from './definitions/expYuji.js';
import { EXP_DENGAI_SKILLS } from './definitions/expDengai.js';

export class SkillRegistry {
  private readonly skills = new Map<string, SkillDefinition>();

  constructor(initialSkills: SkillDefinition[] = [
    ...WEI_SKILLS,
    ...SHU_SKILLS,
    ...WU_SKILLS,
    ...QUN_SKILLS,
    ...STD_EXTRA_SKILLS,
    ...JX_WEI_SHU_SKILLS,
    ...JX_WU_QUN_SKILLS,
    ...LORDS_WU_WEI_SKILLS,
    ...LORDS_QUN_SKILLS,
    ...EXP_SHU1_SKILLS,
    ...EXP_SHU2_SKILLS,
    ...EXP_SHU3_SKILLS,
    ...EXP_WEI1_SKILLS,
    ...EXP_WEI2_SKILLS,
    ...EXP_WU1_SKILLS,
    ...EXP_WU1B_SKILLS,
    ...EXP_WU2_SKILLS,
    ...EXP_WU3_SKILLS,
    ...EXP_QUN1_SKILLS,
    ...EXP_QUN2_SKILLS,
    ...EXP_QUN2B_SKILLS,
    ...EXP_QUN3_SKILLS,
    ...EXP_YUJI_SKILLS,
    ...EXP_DENGAI_SKILLS,
  ]) {
    for (const skill of initialSkills) {
      this.register(skill);
    }
  }

  register(skill: SkillDefinition): void {
    if (this.skills.has(skill.meta.id)) {
      throw new Error(`Duplicate skill id: ${skill.meta.id}`);
    }
    this.skills.set(skill.meta.id, skill);
  }

  get(skillId: string): SkillDefinition | undefined {
    return this.skills.get(skillId);
  }

  getMeta(skillId: string): SkillMeta {
    const def = this.skills.get(skillId);
    if (!def) {
      throw new Error(`Unknown skill id: ${skillId}`);
    }
    return def.meta;
  }

  listAllMeta(): SkillMeta[] {
    return Array.from(this.skills.values()).map((s) => s.meta);
  }
}
