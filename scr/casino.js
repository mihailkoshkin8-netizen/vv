'use strict';

const { ApiError, weightedPick } = require('./util');
const { CASINO, LIMITS } = require('./config');
const { modifiers } = require('./events');

const MAX_BALANCE = 1e15;

function rollRoulette(luck) {
  const symbols = CASINO.roulette.symbols;

  // With luck the machine is more likely to line up a triple.
  const forceTripleChance = Math.min(0.995, 1 - 1 / Math.sqrt(Math.max(1, luck)));
  let reels;
  if (Math.random() < forceTripleChance) {
    const symbol = weightedPick(symbols);
    reels = [symbol, symbol, symbol];
  } else {
    reels = [weightedPick(symbols), weightedPick(symbols), weightedPick(symbols)];
  }

  const ids = reels.map((s) => s.id);
  let base = 0;
  if (ids[0] === ids[1] && ids[1] === ids[2]) base = CASINO.roulette.threeOfKind;
  else if (ids[0] === ids[1] || ids[1] === ids[2] || ids[0] === ids[2]) base = CASINO.roulette.twoOfKind;

  const payoutMult = base * luck;
  return {
    symbols: reels.map((s) => s.emoji),
    symbolIds: ids,
    baseMult: base,
    payoutMult,
  };
}

function rollWheel(luck) {
  const sectors = CASINO.wheel.sectors.map((sector) => ({
    ...sector,
    weight: sector.weight * (1 + sector.mult * (luck - 1) * 0.15),
  }));
  const sector = weightedPick(sectors);
  const index = CASINO.wheel.sectors.findIndex((s) => s.label === sector.label);
  return {
    index,
    label: sector.label,
    payoutMult: sector.mult,
  };
}

function play(db, user, game, rawBet) {
  const bet = Math.trunc(Number(rawBet));
  if (!Number.isFinite(bet) || bet < LIMITS.minBet || bet > LIMITS.maxBet) {
    throw new ApiError(400, 'bad_bet', `Ставка должна быть от ${LIMITS.minBet} до ${LIMITS.maxBet}`);
  }
  if (bet > user.gold) throw new ApiError(400, 'not_enough_gold', 'Недостаточно голды');

  const { luck } = modifiers(db, user);
  const balanceAfterBet = Math.trunc(user.gold) - bet;

  let result;
  if (game === 'roulette') result = rollRoulette(luck);
  else if (game === 'wheel') result = rollWheel(luck);
  else throw new ApiError(400, 'bad_game', 'Неизвестная игра');

  const payout = Math.min(MAX_BALANCE, Math.floor(bet * result.payoutMult));
  user.gold = Math.min(MAX_BALANCE, balanceAfterBet + payout);

  return {
    game,
    bet,
    luck,
    win: payout > bet,
    payout,
    profit: payout - bet,
    balance: Math.trunc(user.gold),
    ...result,
  };
}

module.exports = { play };
