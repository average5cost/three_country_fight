import { formatRank, SUIT_SYMBOL, type Card, type CardKey } from '@sgs/shared';
import type { GameEngine } from '../../core/gameEngine.js';
import type { PlayerState } from '../../core/types.js';

export function canUseGuhuoNow(engine: GameEngine, player: PlayerState): boolean {
  return (
    player.alive &&
    player.hand.length > 0 &&
    !engine.guhuoUsedThisTurn &&
    engine.getEnabledSkills(player).some((s) => s.meta.id === 'feng_guhuo')
  );
}

function applyQuestionFailPenalty(
  engine: GameEngine,
  qPlayer: PlayerState,
  onDone: () => void,
): void {
  const hasCard = qPlayer.hand.length > 0 || engine.getTargetZoneOptions(qPlayer.seatIndex, false).length > 0;
  if (!hasCard) {
    engine.loseHp(qPlayer.seatIndex, 1, onDone);
    return;
  }
  engine.setPending({
    type: 'choose_option',
    targetSeat: qPlayer.seatIndex,
    prompt: '【蛊惑】质疑失败！请选择弃置一张牌或失去 1 点体力（并获得锁定技【缠怨】）',
    canCancel: false,
    skillId: 'yuji_penalty',
    skillName: '蛊惑',
    options: [
      { id: 'discard', label: '弃置一张手牌/装备牌' },
      { id: 'lose_hp', label: '失去 1 点体力' },
    ],
    resolve: (res) => {
      if (res.optionId === 'discard' && qPlayer.hand.length > 0) {
        const dropped = engine.removeHandCards(qPlayer.seatIndex, [qPlayer.hand[0].id]);
        engine.discardCardsWithNotify(qPlayer.seatIndex, dropped);
        engine.addLog('skill', `${qPlayer.name}选择弃置 1 张牌承受【蛊惑】惩罚。`);
        onDone();
      } else if (res.optionId === 'discard') {
        const slot = (['weapon', 'armor', 'horsePlus', 'horseMinus'] as const).find(
          (s) => Boolean(qPlayer.equip[s]),
        );
        if (slot) {
          const eq = engine.removeEquipCard(qPlayer.seatIndex, slot);
          if (eq) engine.discardCardsWithNotify(qPlayer.seatIndex, [eq]);
          onDone();
          return;
        }
        engine.loseHp(qPlayer.seatIndex, 1, onDone);
      } else {
        engine.loseHp(qPlayer.seatIndex, 1, onDone);
      }
    },
  });
}

export function resolveGuhuoQuestioning(
  engine: GameEngine,
  yuji: PlayerState,
  hiddenCard: Card,
  declaredKey: CardKey,
  declaredName: string,
  onPass: (revealed: boolean) => void,
  onFoil: () => void,
): void {
  engine.guhuoUsedThisTurn = true;
  engine.removeHandCards(yuji.seatIndex, [hiddenCard.id]);
  engine.deck.putToResolving([hiddenCard]);
  engine.addLog('skill', `${yuji.name}发动【蛊惑】，扣置 1 张手牌声明为【${declaredName}】！`);

  const questioners = engine
    .getOtherAliveSeats(yuji.seatIndex)
    .filter((s) => !engine.getPlayer(s).activeSkills.some((rs) => rs.id === 'yuji_chanyuan'));

  let idx = 0;
  const askNext = () => {
    if (engine.phase === 'game_over' || idx >= questioners.length) {
      engine.addLog('info', `无人质疑，${yuji.name}的【蛊惑】（【${declaredName}】）生效！`);
      onPass(false);
      return;
    }
    const qPlayer = engine.getPlayer(questioners[idx++]);
    if (!qPlayer.alive) {
      askNext();
      return;
    }
    engine.setPending({
      type: 'choose_option',
      targetSeat: qPlayer.seatIndex,
      prompt: `${yuji.name}发动【蛊惑】扣置了一张牌，声称是【${declaredName}】，是否质疑？`,
      canCancel: false,
      skillId: 'feng_guhuo_question',
      skillName: '蛊惑质疑',
      options: [
        { id: 'pass', label: '不质疑（放行）' },
        { id: 'question', label: '质疑！（假则作废摸1牌；真则受罚并获【缠怨】）' },
      ],
      resolve: (res) => {
        if (res.optionId !== 'question') {
          askNext();
          return;
        }
        const reveal = `${SUIT_SYMBOL[hiddenCard.suit]}${formatRank(hiddenCard.rank)}【${hiddenCard.name}】`;
        if (hiddenCard.key !== declaredKey) {
          engine.deck.flushResolvingToDiscard([hiddenCard.id]);
          engine.drawCards(qPlayer.seatIndex, 1);
          engine.addLog('skill', `${qPlayer.name}质疑成功！扣置牌实为 ${reveal}（假），此牌作废，${qPlayer.name}摸 1 张牌！`);
          onFoil();
          return;
        }
        engine.acquireSkill(qPlayer.seatIndex, 'yuji_chanyuan', 'acquired');
        engine.addLog('skill', `${qPlayer.name}质疑失败！扣置牌确为 ${reveal}（真），${qPlayer.name}获得锁定技【缠怨】！`);
        applyQuestionFailPenalty(engine, qPlayer, () => {
          if (engine.phase !== 'game_over') onPass(true);
        });
      },
    });
  };
  askNext();
}
