import type { PlayerState } from './types.js';
import type { GameEngine } from './gameEngine.js';
import { resolveGuhuoQuestioning } from '../skills/definitions/guhuoHelper.js';

/**
 * 濒死求桃流水线（DyingService）：
 * 按顺时针询问符合模式规则的救援者（1v1 仅自救，2v2/身份场可互救），支持【桃】与回合外【急救】转化。
 */
export function resolveDyingIfNeeded(
  engine: GameEngine,
  dying: PlayerState,
  killerSeat: number | null,
  onDone: () => void,
): void {
  if (!dying.alive || dying.hp > 0 || engine.phase === 'game_over') {
    onDone();
    return;
  }

  engine.addLog('damage', `${dying.name}进入濒死状态（体力 ${dying.hp}），需要【桃】救援！`);
  const turnOwner = engine.getPlayer(engine.currentSeat);
  const wanshaActive =
    Boolean(turnOwner?.alive) &&
    engine.getEnabledSkills(turnOwner).some((s) => s.meta.id === 'lin_wansha');
  const helperSeats = engine
    .getClockwiseAliveSeats(engine.currentSeat)
    .filter((seat) => {
      if (!engine.mode.canAssistDying(engine.getPlayer(seat), dying)) return false;
      if (wanshaActive && seat !== dying.seatIndex && seat !== engine.currentSeat) return false;
      return true;
    });

  let helperIdx = 0;
  let askedAnyHelper = false;

  const askNextHelper = () => {
    if (engine.phase === 'game_over' || !dying.alive || dying.hp > 0) {
      onDone();
      return;
    }
    if (helperIdx >= helperSeats.length) {
      if (!askedAnyHelper && engine.enableBlindDelay) {
        engine.requestBlindWait('等待全场响应【桃】...', () => {
          engine.killPlayer(dying.seatIndex, killerSeat);
          onDone();
        });
        return;
      }
      engine.killPlayer(dying.seatIndex, killerSeat);
      onDone();
      return;
    }

    const helper = engine.getPlayer(helperSeats[helperIdx]);
    if (!helper.alive) {
      helperIdx++;
      askNextHelper();
      return;
    }

    const locked = helper.turnFlags.lockedByXiongluan;
    const validHand = locked ? [] : helper.hand.filter((c) => c.key === 'peach').map((c) => c.id);
    const conversions = locked ? [] : engine.getUsableConversions(helper, 'ask_peach');
    if (validHand.length === 0 && conversions.length === 0) {
      helperIdx++;
      askNextHelper();
      return;
    }
    askedAnyHelper = true;

    const isSelf = helper.seatIndex === dying.seatIndex;
    const needed = 1 - dying.hp;
    engine.setPending({
      type: 'ask_peach',
      targetSeat: helper.seatIndex,
      dyingSeat: dying.seatIndex,
      prompt: isSelf
        ? `你处于濒死状态（还需 ${needed} 个【桃】），是否使用【桃】自救？`
        : `${dying.name}处于濒死状态（还需 ${needed} 个【桃】），是否对其使用【桃】？`,
      canCancel: true,
      minCount: 1,
      maxCount: 1,
      validHandCardIds: validHand,
      convertSkills: conversions,
      resolve: (payload) => {
        if (payload.cancel) {
          helperIdx++;
          askNextHelper();
          return;
        }
        if (payload.skillId === 'feng_guhuo' && payload.handCardIds?.[0]) {
          const hidden = helper.hand.find((c) => c.id === payload.handCardIds![0]);
          if (hidden) {
            resolveGuhuoQuestioning(
              engine,
              helper,
              hidden,
              'peach',
              '桃',
              () => {
                engine.deck.flushResolvingToDiscard([hidden.id]);
                engine.heal(dying.seatIndex, 1);
                engine.addLog('heal', `${helper.name}通过【蛊惑】使用【桃】救援了${dying.name}（体力 ${dying.hp}/${dying.maxHp}）！`);
                if (dying.hp > 0) onDone();
                else askNextHelper();
              },
              () => askNextHelper(),
            );
            return;
          }
        }
        const played = engine.consumeResponseCard(helper, payload, 'peach');
        if (!played) {
          helperIdx++;
          askNextHelper();
          return;
        }
        engine.recordTableCard(helper.seatIndex, played, '濒死救援');
        engine.deck.discard(played.sourceCards);
        const wuJiuyuanBonus =
          helper.seatIndex !== dying.seatIndex &&
          (helper.factionOverride ?? helper.hero.faction) === 'wu' &&
          engine.getEnabledSkills(dying).some((s) => s.meta.id === 'std_jiuyuan')
            ? 1
            : 0;
        engine.heal(dying.seatIndex, 1 + wuJiuyuanBonus);
        engine.addLog(
          'heal',
          `${helper.name}${played.skillName ? `发动【${played.skillName}】` : ''}使用【桃】救援了${dying.name}${wuJiuyuanBonus ? '（触发主公技【救援】额外 +1 体力！）' : ''}（体力 ${dying.hp}/${dying.maxHp}）。`,
        );
        if (dying.hp > 0) {
          onDone();
        } else {
          askNextHelper();
        }
      },
    });
  };

  askNextHelper();
}
