import type { HeroProfile } from '@sgs/shared';
import { HERO_PROFILES } from '../data/heroes.js';
import type { HeroQueryFilter, IHeroRepository } from './interfaces.js';

export class StaticHeroRepository implements IHeroRepository {
  private readonly heroes: HeroProfile[];
  private readonly byId: Map<string, HeroProfile>;

  constructor(profiles: HeroProfile[] = HERO_PROFILES) {
    this.heroes = profiles;
    this.byId = new Map(profiles.map((h) => [h.id, h]));
  }

  getAll(filter?: HeroQueryFilter): HeroProfile[] {
    return this.heroes.filter((hero) => {
      if (filter?.implementedOnly && !hero.implemented) return false;
      if (filter?.enabledOnly && !hero.implemented) return false;
      if (filter?.editions && filter.editions.length > 0 && !filter.editions.includes(hero.edition)) {
        return false;
      }
      if (filter?.factions && filter.factions.length > 0 && !filter.factions.includes(hero.faction)) {
        return false;
      }
      if (filter?.pack && hero.pack !== filter.pack) return false;
      return true;
    });
  }

  getById(id: string): HeroProfile | undefined {
    return this.byId.get(id);
  }

  getByCode(code: string): HeroProfile[] {
    return this.heroes.filter((h) => h.code === code);
  }
}
