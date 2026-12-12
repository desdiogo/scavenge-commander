/*
 * Scavenge Commander
 * Version: 1.0.0
 * Author: desdiogo
 * Inspired by Mass Scavenging by Sophie "Shinko to Kuma"
 * Description: Calculates and shows an optimized mass-scavenging plan for
 *   Tribal Wars (time presets, troop profiles, safety reserve, unit priority,
 *   return timer with banner/title alerts and a round summary).
 *   Nothing is automatic: the player sends each batch with one click.
 *
 * Published through the official Script Library. For testing on the beta
 * world only, it can be loaded from the quick bar:
 *   javascript:$.getScript('https://cdn.jsdelivr.net/gh/desdiogo/scavenge-commander@main/script.js');
 */
(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // Constants
  // ---------------------------------------------------------------------------

  const SCRIPT_NAME = 'Scavenge Commander';
  const VERSION = '1.0.0';
  const PANEL_ID = 'scavenge-commander';
  const STYLE_ID = 'scavenge-commander-style';
  const STORAGE_KEY = 'scavengeCommander_v1';
  const STORAGE_VERSION = 1;
  const LOG_PREFIX = '[Scavenge Commander]';

  // Time units.
  const MS_PER_SECOND = 1000;
  const SECONDS_PER_MINUTE = 60;
  const SECONDS_PER_HOUR = 3600;

  const MIN_REQUEST_GAP_MS = 200; // never more than ~5 requests per second
  const BATCH_SIZE = 50;
  const SEND_COOLDOWN_MS = MS_PER_SECOND;
  // The game refuses a scavenging squad with less than this population.
  const MIN_SQUAD_POP = 10;
  // World data (interface.php) is read at most once per this period per world.
  // Script Library rule: no world data collection more than once per hour.
  const UNIT_INFO_TTL_MS = 24 * SECONDS_PER_HOUR * MS_PER_SECOND;
  const UPCOMING_LIST_SIZE = 10;
  const TIMER_TICK_MS = MS_PER_SECOND; // countdown refresh (display only)
  const PROFILE_NAME_MAX_LENGTH = 40;
  // Tolerance for floating point drift when rounding carry values.
  const FLOAT_EPSILON = 1e-9;
  // Core.sharedTime binary search: stop when the window is this small (seconds)
  // or after this many steps.
  const SHARED_TIME_PRECISION_S = 0.5;
  const SHARED_TIME_MAX_STEPS = 60;
  // Parser: how deep to look inside nested data objects.
  const MAX_DATA_DEPTH = 5;
  // Timestamps at or above this are epoch milliseconds; below, epoch seconds.
  const EPOCH_MS_THRESHOLD = 1e12;
  // Time zones shift in steps of 15 minutes.
  const TIMEZONE_STEP_MS = 15 * SECONDS_PER_MINUTE * MS_PER_SECOND;
  // Console debug helper: how many keys of each data object it lists.
  const DEBUG_KEYS_SHOWN = 12;
  const OPTION_IDS = [1, 2, 3, 4];

  // Units that can never scavenge (or must never be sent).
  const EXCLUDED_UNITS = ['snob', 'militia', 'spy', 'ram', 'catapult'];
  const NOBLE_UNIT = 'snob';
  const PALADIN_UNIT = 'knight';

  const PRESET_HOURS = { short: 2, medium: 4, sleep: 8 };
  function presetSeconds(key) { return PRESET_HOURS[key] * SECONDS_PER_HOUR; }

  const TROOP_PROFILES = {
    attack: ['axe', 'light', 'marcher'],
    defense: ['spear', 'sword', 'archer'],
    all: null // every scavenging unit except the paladin
  };

  const PRIORITIES = ['carry', 'cheap', 'proportional'];
  const SPLIT_MODES = ['together', 'loot'];

  // Fallback only, when the page does not send loot_factor for an option.
  const DEFAULT_LOOT_FACTORS = { 1: 0.10, 2: 0.25, 3: 0.50, 4: 0.75 };

  // Fallback only: carry and costs are read from the game whenever possible.
  const DEFAULT_UNIT_DATA = {
    spear: { carry: 25, pop: 1, wood: 50, stone: 30, iron: 10 },
    sword: { carry: 15, pop: 1, wood: 30, stone: 30, iron: 70 },
    axe: { carry: 10, pop: 1, wood: 60, stone: 30, iron: 40 },
    archer: { carry: 10, pop: 1, wood: 100, stone: 30, iron: 60 },
    light: { carry: 80, pop: 4, wood: 125, stone: 100, iron: 250 },
    marcher: { carry: 50, pop: 5, wood: 250, stone: 100, iron: 150 },
    heavy: { carry: 50, pop: 6, wood: 200, stone: 150, iron: 600 },
    knight: { carry: 100, pop: 10, wood: 20, stone: 20, iron: 40 }
  };

  // ---------------------------------------------------------------------------
  // i18n
  // ---------------------------------------------------------------------------

  const I18N = {
    'pt-BR': {
      languageName: 'Português (Brasil)',
      language: 'Idioma',
      close: 'Fechar',
      manualNote: 'Nada é enviado sozinho: o script calcula o plano e você envia cada lote com um clique.',
      redirecting: 'Abrindo a tela de coleta em massa... Rode o script de novo quando a página carregar.',
      timeTitle: 'Tempo da coleta',
      presetShort: 'Ciclo curto (2h)',
      presetMedium: 'Ciclo médio (4h)',
      presetSleep: 'Dormir (8h)',
      customTime: 'Personalizado (hh:mm)',
      invalidTime: 'Tempo inválido. Use hh:mm (ex.: 03:30).',
      minTimeHint: 'Coleta mais curta possível neste mundo: cerca de {min}.',
      timeTooShort: 'Tempo curto demais: neste mundo a coleta mais curta dura cerca de {min}. Escolha um tempo maior.',
      unitsTitle: 'Tropas',
      unit: 'Unidade',
      use: 'Usar',
      globalReserve: 'Reserva',
      globalReserveHelp: 'Quantidade que fica em casa em cada aldeia. Para valores diferentes em aldeias específicas, use a Reserva por aldeia.',
      profileAttack: 'Ataque',
      profileDefense: 'Defesa',
      profileAll: 'Todos',
      neverKnight: 'Nunca enviar o paladino',
      nobleNote: 'Nobres nunca são enviados.',
      optionsTitle: 'Opções de coleta',
      option: 'Opção {n}',
      splitTitle: 'Divisão entre as opções',
      splitTogether: 'Todas voltam juntas',
      splitLoot: 'Maior saque (encher a mais alta primeiro)',
      splitTogetherHelp: 'Divide as tropas para todas as opções voltarem quase no mesmo horário. Com poucas tropas, tudo volta antes do tempo escolhido; com tropas de sobra, cada opção vai cheia até esse tempo.',
      splitLootHelp: 'Enche a Extrema, depois a Grande, a Média e a Pequena, cada uma até o tempo escolhido. Traz mais por rodada, mas a rodada demora mais e as opções voltam em horários diferentes.',
      priorityTitle: 'Prioridade (quando sobram tropas)',
      priorityCarry: 'Maior carga primeiro',
      priorityCheap: 'Mais barato de repor primeiro',
      priorityProportional: 'Proporcional',
      villageReserveTitle: 'Reserva por aldeia',
      villageReserveHelp: 'Uma aldeia por linha. Ex.: 500|500 spear=1000 sword=200',
      reserveBadCoord: 'Linha {line} ignorada: comece com a coordenada da aldeia. Ex.: 500|500 spear=1000',
      reserveBadToken: 'Linha {line} ignorada: "{token}" não está no formato unidade=quantidade. Ex.: spear=1000',
      reserveBadUnit: 'Linha {line} ignorada: a unidade "{unit}" não existe neste mundo. Use: {units}',
      profilesTitle: 'Perfis salvos',
      profileName: 'Nome do perfil',
      save: 'Salvar',
      load: 'Carregar',
      delete: 'Excluir',
      noProfiles: '(nenhum perfil salvo)',
      profileSaved: 'Perfil "{name}" salvo.',
      profileLoaded: 'Perfil "{name}" carregado.',
      profileDeleted: 'Perfil "{name}" excluído.',
      profileNameRequired: 'Digite um nome para o perfil.',
      calculate: 'Calcular',
      loadingPage: 'Lendo página {n} de {total}...',
      loadingUnits: 'Lendo dados das unidades...',
      calcDone: 'Plano calculado. Confira o resumo e envie cada lote quando quiser.',
      summaryEmpty: 'Clique em Calcular para ver o plano. Nada será enviado.',
      wood: 'Madeira',
      clay: 'Argila',
      iron: 'Ferro',
      lastReturn: 'Tudo volta às',
      villages: 'Aldeias',
      squads: 'Envios',
      batches: 'Lotes',
      noSquads: 'Nenhum envio possível com essas configurações.',
      noVillages: 'Nenhuma aldeia encontrada neste grupo. Escolha outro grupo na tela de coleta em massa e clique em Calcular de novo.',
      skipped: 'Aldeias ignoradas: {noTroops} sem tropas disponíveis, {tooFew} com menos de 10 de população para enviar, {noRally} sem praça de reunião, {noOptions} sem opção livre.',
      noCoord: 'Sem coordenada conhecida: reserva por aldeia não aplicada em {n} aldeia(s).',
      batchesTitle: 'Envio (um clique por lote)',
      sendNext: 'Enviar lote {n} de {total} ({count} envios)',
      sendNextOne: 'Enviar lote {n} de {total} (1 envio)',
      batchSendingN: 'Enviando lote {n} de {total}...',
      batchProgress: '{done} de {total} lotes enviados',
      allSent: 'Todos os lotes foram enviados.',
      batchStopped: 'Envio interrompido porque um lote falhou. Clique em Calcular de novo.',
      squadsRefused: 'O jogo recusou {n} envio(s).',
      testBatchSize: 'Modo de teste: até {n} envio(s) por lote. Recarregue a página para voltar a 50.', // test-only
      sendFailed: 'Falha ao enviar o lote. Os outros lotes foram bloqueados: clique em Calcular de novo.',
      recalcNeeded: 'As configurações mudaram. Clique em Calcular de novo para ver o botão de envio.',
      previewTitle: 'Prévia',
      showPreview: 'Mostrar prévia',
      hidePreview: 'Esconder prévia',
      village: 'Aldeia',
      carry: 'Carga',
      loot: 'Saque',
      returnAt: 'Retorno',
      locked: 'bloqueada',
      running: 'em andamento',
      timerTitle: 'Próximos retornos',
      nextReturn: 'Próxima volta',
      noReturns: 'Nenhuma coleta em andamento nas páginas lidas.',
      timerHint: 'Clique em Calcular para atualizar com todas as páginas.',
      returnedAlert: '{n} coleta(s) voltaram!',
      titleAlert: 'Coleta voltou',
      dismiss: 'OK',
      errorData: 'Não foi possível ler os dados da coleta em massa nesta página.',
      errorBotCheck: 'O jogo pediu a verificação contra bots. Resolva-a e tente de novo.',
      errorRequest: 'Erro ao carregar a página {n}.',
      errorGeneric: 'Ocorreu um erro. Veja o console (F12).',
      optionNames: { 1: 'Pequena Coleta', 2: 'Média Coleta', 3: 'Grande Coleta', 4: 'Extrema Coleta' },
      units: {
        spear: 'Lanceiro', sword: 'Espadachim', axe: 'Bárbaro', archer: 'Arqueiro',
        spy: 'Explorador', light: 'Cavalaria leve', marcher: 'Arqueiro a cavalo',
        heavy: 'Cavalaria pesada', ram: 'Aríete', catapult: 'Catapulta',
        knight: 'Paladino', snob: 'Nobre', militia: 'Milícia'
      }
    },
    en: {
      languageName: 'English',
      language: 'Language',
      close: 'Close',
      manualNote: 'Nothing is sent automatically: the script calculates the plan and you send each batch with one click.',
      redirecting: 'Opening the mass scavenging screen... Run the script again once the page loads.',
      timeTitle: 'Scavenging time',
      presetShort: 'Short cycle (2h)',
      presetMedium: 'Medium cycle (4h)',
      presetSleep: 'Sleep (8h)',
      customTime: 'Custom (hh:mm)',
      invalidTime: 'Invalid time. Use hh:mm (e.g. 03:30).',
      minTimeHint: 'Shortest possible scavenge on this world: about {min}.',
      timeTooShort: 'Time too short: on this world the shortest scavenge takes about {min}. Pick a longer time.',
      unitsTitle: 'Troops',
      unit: 'Unit',
      use: 'Use',
      globalReserve: 'Reserve',
      globalReserveHelp: 'How many stay home in every village. For different values in specific villages, use the Per-village reserve.',
      profileAttack: 'Attack',
      profileDefense: 'Defense',
      profileAll: 'All',
      neverKnight: 'Never send the paladin',
      nobleNote: 'Noblemen are never sent.',
      optionsTitle: 'Scavenging options',
      option: 'Option {n}',
      splitTitle: 'Split between options',
      splitTogether: 'All return together',
      splitLoot: 'Most loot (fill the highest first)',
      splitTogetherHelp: 'Splits the troops so every option returns at about the same time. With few troops, everything returns before the chosen time; with spare troops, each option is filled up to that time.',
      splitLootHelp: 'Fills Great, then Clever, Humble and Lackadaisical, each up to the chosen time. Brings more per round, but the round takes longer and the options return at different times.',
      priorityTitle: 'Priority (when there are spare troops)',
      priorityCarry: 'Highest carry first',
      priorityCheap: 'Cheapest to replace first',
      priorityProportional: 'Proportional',
      villageReserveTitle: 'Per-village reserve',
      villageReserveHelp: 'One village per line. E.g. 500|500 spear=1000 sword=200',
      reserveBadCoord: 'Line {line} ignored: start with the village coordinate. E.g. 500|500 spear=1000',
      reserveBadToken: 'Line {line} ignored: "{token}" is not in the unit=amount format. E.g. spear=1000',
      reserveBadUnit: 'Line {line} ignored: the unit "{unit}" does not exist in this world. Use: {units}',
      profilesTitle: 'Saved profiles',
      profileName: 'Profile name',
      save: 'Save',
      load: 'Load',
      delete: 'Delete',
      noProfiles: '(no saved profiles)',
      profileSaved: 'Profile "{name}" saved.',
      profileLoaded: 'Profile "{name}" loaded.',
      profileDeleted: 'Profile "{name}" deleted.',
      profileNameRequired: 'Type a name for the profile.',
      calculate: 'Calculate',
      loadingPage: 'Reading page {n} of {total}...',
      loadingUnits: 'Reading unit data...',
      calcDone: 'Plan ready. Check the summary and send each batch when you want.',
      summaryEmpty: 'Click Calculate to see the plan. Nothing will be sent.',
      wood: 'Wood',
      clay: 'Clay',
      iron: 'Iron',
      lastReturn: 'All back at',
      villages: 'Villages',
      squads: 'Squads',
      batches: 'Batches',
      noSquads: 'No squad can be sent with these settings.',
      noVillages: 'No villages found in this group. Pick another group on the mass scavenging screen and click Calculate again.',
      skipped: 'Skipped villages: {noTroops} without available troops, {tooFew} with less than 10 population to send, {noRally} without rally point, {noOptions} without a free option.',
      noCoord: 'Unknown coordinates: per-village reserve not applied to {n} village(s).',
      batchesTitle: 'Send (one click per batch)',
      sendNext: 'Send batch {n} of {total} ({count} squads)',
      sendNextOne: 'Send batch {n} of {total} (1 squad)',
      batchSendingN: 'Sending batch {n} of {total}...',
      batchProgress: '{done} of {total} batches sent',
      allSent: 'All batches have been sent.',
      batchStopped: 'Sending stopped because a batch failed. Click Calculate again.',
      squadsRefused: 'The game refused {n} squad(s).',
      testBatchSize: 'Test mode: up to {n} squad(s) per batch. Reload the page to go back to 50.', // test-only
      sendFailed: 'Sending the batch failed. The other batches were blocked: click Calculate again.',
      recalcNeeded: 'Settings changed. Click Calculate again to get the send button.',
      previewTitle: 'Preview',
      showPreview: 'Show preview',
      hidePreview: 'Hide preview',
      village: 'Village',
      carry: 'Carry',
      loot: 'Loot',
      returnAt: 'Return',
      locked: 'locked',
      running: 'running',
      timerTitle: 'Upcoming returns',
      nextReturn: 'Next return',
      noReturns: 'No scavenging running in the pages read.',
      timerHint: 'Click Calculate to refresh with every page.',
      returnedAlert: '{n} scavenge(s) returned!',
      titleAlert: 'Scavenge returned',
      dismiss: 'OK',
      errorData: 'Could not read the mass scavenging data on this page.',
      errorBotCheck: 'The game is asking for the bot check. Solve it and try again.',
      errorRequest: 'Error loading page {n}.',
      errorGeneric: 'Something went wrong. See the console (F12).',
      optionNames: { 1: 'Lackadaisical Looters', 2: 'Humble Haulers', 3: 'Clever Collectors', 4: 'Great Gatherers' },
      units: {
        spear: 'Spear fighter', sword: 'Swordsman', axe: 'Axeman', archer: 'Archer',
        spy: 'Scout', light: 'Light cavalry', marcher: 'Mounted archer',
        heavy: 'Heavy cavalry', ram: 'Ram', catapult: 'Catapult',
        knight: 'Paladin', snob: 'Nobleman', militia: 'Militia'
      }
    }
  };

  const FALLBACK_LANG = 'en';
  let currentLang = 'pt-BR';

  function t(key, params) {
    const dict = I18N[currentLang] || I18N[FALLBACK_LANG];
    let text = dict[key];
    if (text === undefined) text = I18N[FALLBACK_LANG][key];
    if (text === undefined) return key;
    if (params) {
      Object.keys(params).forEach(function (name) {
        text = text.split('{' + name + '}').join(String(params[name]));
      });
    }
    return text;
  }

  function unitName(unit) {
    const dict = I18N[currentLang] || I18N[FALLBACK_LANG];
    return (dict.units && dict.units[unit]) || I18N[FALLBACK_LANG].units[unit] || unit;
  }

  /**
   * Saved choice → Portuguese server (locale or .com.br) → browser language → English.
   * The browser language matters on beta worlds (e.g. ZZ1), whose game locale is English.
   */
  function detectLanguage(saved, gameData, hostname, browserLanguages) {
    if (saved && I18N[saved]) return saved;
    const locale = String((gameData && gameData.locale) || '').replace('_', '-').toLowerCase();
    if (locale.indexOf('pt') === 0) return 'pt-BR';
    if (/\.com\.br$/i.test(hostname || '')) return 'pt-BR';
    const browser = (browserLanguages || []).map(function (l) { return String(l).toLowerCase(); });
    for (let i = 0; i < browser.length; i++) {
      if (browser[i].indexOf('pt') === 0) return 'pt-BR';
      if (browser[i].indexOf('en') === 0) return 'en';
    }
    return FALLBACK_LANG;
  }

  function browserLanguages() {
    if (typeof navigator === 'undefined') return [];
    return navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
  }

  // ---------------------------------------------------------------------------
  // Core calculation (pure functions: no DOM, no globals)
  // ---------------------------------------------------------------------------

  const Core = {
    /** Duration in seconds of a squad with the given total carry. */
    durationForCarry: function (base, carry) {
      if (!(carry > 0)) return 0;
      const lf = base.loot_factor;
      // The 100 is part of the game's own formula (see CLAUDE.md 5.2).
      return (Math.pow(carry * carry * 100 * lf * lf, base.duration_exponent) +
        base.duration_initial_seconds) * base.duration_factor;
    },

    /** Largest integer carry whose duration fits in `seconds`. */
    maxCarryForTime: function (base, seconds) {
      const inner = seconds / base.duration_factor - base.duration_initial_seconds;
      if (!(inner > 0) || !(base.loot_factor > 0)) return 0;
      const carry = Math.sqrt(Math.pow(inner, 1 / base.duration_exponent) / 100) / base.loot_factor;
      let result = Math.floor(carry);
      // Guard against floating point drift: never exceed the chosen time.
      while (result > 0 && Core.durationForCarry(base, result) > seconds) result--;
      return result;
    },

    /** "hh:mm" -> seconds, or null when invalid. */
    parseTime: function (text) {
      const m = /^\s*(\d{1,2})\s*:\s*(\d{1,2})\s*$/.exec(String(text || ''));
      if (!m) return null;
      const h = Number(m[1]);
      const min = Number(m[2]);
      if (min > 59) return null;
      const total = h * SECONDS_PER_HOUR + min * SECONDS_PER_MINUTE;
      return total > 0 ? total : null;
    },

    /**
     * Shortest time (seconds) in which any of the enabled options can run at all:
     * below duration_initial_seconds × duration_factor no carry fits. null if unknown.
     */
    minDuration: function (optionBases, enabledOptions) {
      let min = null;
      Object.keys(optionBases || {}).forEach(function (id) {
        if (enabledOptions && !enabledOptions[id]) return;
        const base = optionBases[id];
        const seconds = Math.ceil(base.duration_initial_seconds * base.duration_factor);
        if (seconds > 0 && (min === null || seconds < min)) min = seconds;
      });
      return min;
    },

    formatHhMm: function (seconds) {
      const h = Math.floor(seconds / SECONDS_PER_HOUR);
      const m = Math.floor((seconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);
      return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
    },

    /**
     * Parses per-village reserve rules, one per line: "500|500 spear=1000 sword=200".
     * Invalid lines are skipped whole. Returns { rules: { "500|500": { spear: 1000 } },
     * errors: [lineNumber], problems: [{ line, reason: 'coord'|'token'|'unit', token? }] }.
     */
    parseReserveRules: function (text, unitKeys) {
      const rules = {};
      const errors = [];
      const problems = [];
      String(text || '').split(/\r?\n/).forEach(function (rawLine, index) {
        const line = rawLine.trim();
        if (!line || line.charAt(0) === '#') return;
        const m = /^(\d{1,3})\s*\|\s*(\d{1,3})\s+(.+)$/.exec(line);
        if (!m) {
          errors.push(index + 1);
          problems.push({ line: index + 1, reason: 'coord' });
          return;
        }
        const coord = Number(m[1]) + '|' + Number(m[2]);
        const tokens = m[3].replace(/\s*([=:])\s*/g, '$1').split(/[\s,;]+/).filter(Boolean);
        const rule = {};
        let problem = null;
        tokens.forEach(function (token) {
          if (problem) return;
          const tm = /^([a-z_]+)\s*[=:]\s*(\d+)$/i.exec(token);
          if (!tm) { problem = { line: index + 1, reason: 'token', token: token }; return; }
          const unit = tm[1].toLowerCase();
          if (unitKeys.indexOf(unit) === -1) { problem = { line: index + 1, reason: 'unit', token: unit }; return; }
          rule[unit] = Number(tm[2]);
        });
        if (problem) { errors.push(index + 1); problems.push(problem); return; }
        rules[coord] = Object.assign(rules[coord] || {}, rule);
      });
      return { rules: rules, errors: errors, problems: problems };
    },

    /** Troops that may be sent from a village: home minus reserve, enabled units only. */
    computeAvailable: function (home, units, enabled, globalReserve, villageRule, neverKnight) {
      const out = {};
      units.forEach(function (unit) {
        if (unit === NOBLE_UNIT) return;
        if (unit === PALADIN_UNIT && neverKnight) return;
        if (!enabled[unit]) return;
        const reserve = villageRule && villageRule[unit] !== undefined
          ? villageRule[unit]
          : (Number(globalReserve[unit]) || 0);
        const count = Math.floor((Number(home[unit]) || 0) - reserve);
        if (count > 0) out[unit] = count;
      });
      return out;
    },

    /** Order in which units are used to fill a squad. */
    unitOrder: function (units, priority, unitData) {
      const list = units.filter(function (u) { return unitData[u] && unitData[u].carry > 0; });
      if (priority === 'cheap') {
        const costPerCarry = function (u) {
          const d = unitData[u];
          return ((d.wood || 0) + (d.stone || 0) + (d.iron || 0)) / d.carry;
        };
        return list.sort(function (a, b) { return costPerCarry(a) - costPerCarry(b) || a.localeCompare(b); });
      }
      return list.sort(function (a, b) { return unitData[b].carry - unitData[a].carry || a.localeCompare(b); });
    },

    /** Picks troops from `pool` for one squad, carry <= cap. Does not mutate `pool`. */
    fillSquad: function (pool, cap, order, unitData, priority) {
      const counts = {};
      let remaining = Math.floor(cap);
      if (remaining <= 0) return { counts: counts, carry: 0 };

      if (priority === 'proportional') {
        let poolCarry = 0;
        order.forEach(function (u) { poolCarry += (pool[u] || 0) * unitData[u].carry; });
        if (poolCarry > 0) {
          const fraction = Math.min(1, remaining / poolCarry);
          order.forEach(function (u) {
            const c = unitData[u].carry;
            let n = Math.floor((pool[u] || 0) * fraction);
            while (n > 0 && n * c > remaining) n--;
            if (n > 0) { counts[u] = n; remaining -= n * c; }
          });
        }
      }

      // Greedy fill (main step for carry/cheap, leftover capacity for proportional).
      order.forEach(function (u) {
        const c = unitData[u].carry;
        const free = (pool[u] || 0) - (counts[u] || 0);
        const n = Math.min(free, Math.floor(remaining / c));
        if (n > 0) { counts[u] = (counts[u] || 0) + n; remaining -= n * c; }
      });

      // Carry per unit may be fractional (carry factor): round the total down.
      return { counts: counts, carry: Math.floor(Math.floor(cap) - remaining + FLOAT_EPSILON) };
    },

    /** Exact carry of a set of unit counts (may be fractional with a carry factor). */
    squadCarry: function (counts, unitData) {
      let carry = 0;
      Object.keys(counts).forEach(function (u) { carry += counts[u] * unitData[u].carry; });
      return carry;
    },

    /**
     * Shortest duration (<= maxSeconds) at which the options in `bases`
     * together can carry `totalCarry`. Options sent with their max carry for
     * this duration all return at about the same time. Returns maxSeconds when
     * the troops do not all fit in it.
     */
    sharedTime: function (bases, totalCarry, maxSeconds) {
      const capacityAt = function (seconds) {
        return bases.reduce(function (sum, b) { return sum + Core.maxCarryForTime(b, seconds); }, 0);
      };
      if (totalCarry <= 0 || capacityAt(maxSeconds) <= totalCarry) return maxSeconds;
      let lo = 0;
      let hi = maxSeconds;
      for (let i = 0; i < SHARED_TIME_MAX_STEPS && hi - lo > SHARED_TIME_PRECISION_S; i++) {
        const mid = (lo + hi) / 2;
        if (capacityAt(mid) >= totalCarry) hi = mid;
        else lo = mid;
      }
      return hi;
    },

    /** Population of a set of unit counts. */
    squadPop: function (counts, unitData) {
      let pop = 0;
      Object.keys(counts).forEach(function (u) {
        const known = unitData[u] && unitData[u].pop;
        pop += counts[u] * (known > 0 ? known : ((DEFAULT_UNIT_DATA[u] || {}).pop || 1));
      });
      return pop;
    },

    /**
     * Splits `pool` (mutated) between the options in `bases` (sorted by loot
     * factor, best first). Returns one { counts, carry } per option.
     * 'together': every option gets the carry that makes it last the same
     * time, the shortest time that still fits all available troops (never more
     * than ctx.seconds). 'loot': every option is filled up to ctx.seconds.
     */
    assignSquads: function (pool, bases, order, unitData, ctx) {
      let target = ctx.seconds;
      if (ctx.split === 'together') {
        target = Core.sharedTime(bases, Core.squadCarry(pool, unitData), ctx.seconds);
      }

      const picks = bases.map(function (base) {
        const squad = Core.fillSquad(pool, Core.maxCarryForTime(base, target), order, unitData, ctx.priority);
        Object.keys(squad.counts).forEach(function (u) { pool[u] -= squad.counts[u]; });
        return squad;
      });

      // Units that did not fit (whole units only) may still fit in the room
      // left up to ctx.seconds. The time limit is never exceeded.
      if (target < ctx.seconds) {
        bases.forEach(function (base, i) {
          const used = Math.ceil(Core.squadCarry(picks[i].counts, unitData) - FLOAT_EPSILON);
          const room = Core.maxCarryForTime(base, ctx.seconds) - used;
          const extra = Core.fillSquad(pool, room, order, unitData, 'carry');
          if (extra.carry <= 0) return;
          Object.keys(extra.counts).forEach(function (u) {
            pool[u] -= extra.counts[u];
            picks[i].counts[u] = (picks[i].counts[u] || 0) + extra.counts[u];
          });
          picks[i].carry = Math.floor(Core.squadCarry(picks[i].counts, unitData) + FLOAT_EPSILON);
        });
      }
      return picks;
    },

    /** Unit data with carry multiplied by the village's carry factor (paladin skills etc.). */
    scaleCarry: function (unitData, factor) {
      const f = factor > 0 ? factor : 1;
      if (f === 1) return unitData;
      const out = {};
      Object.keys(unitData).forEach(function (u) {
        out[u] = Object.assign({}, unitData[u], { carry: unitData[u].carry * f });
      });
      return out;
    },

    /**
     * Plans one village.
     * ctx: { units, unitData, enabledUnits, globalReserve, reserveRules, neverKnight, split: 'together'|'loot',
     *        enabledOptions: {id: bool}, optionBases: {id: base}, seconds, priority, now, minSquadPop? }
     */
    planVillage: function (village, ctx) {
      const result = { village: village, squads: [], skipped: null, coordMissing: false };
      if (!village.hasRallyPoint) { result.skipped = 'noRally'; return result; }

      let rule = null;
      if (village.coord) rule = ctx.reserveRules[village.coord] || null;
      else if (Object.keys(ctx.reserveRules).length) result.coordMissing = true;

      const pool = Core.computeAvailable(village.home, ctx.units, ctx.enabledUnits,
        ctx.globalReserve, rule, ctx.neverKnight);
      if (!Object.keys(pool).length) { result.skipped = 'noTroops'; return result; }

      const candidates = village.options.filter(function (o) {
        return !o.locked && !o.running && ctx.enabledOptions[o.id] && ctx.optionBases[o.id];
      }).sort(function (a, b) {
        return ctx.optionBases[b.id].loot_factor - ctx.optionBases[a.id].loot_factor;
      });
      if (!candidates.length) { result.skipped = 'noOptions'; return result; }

      const unitData = Core.scaleCarry(ctx.unitData, village.carryFactor);
      const order = Core.unitOrder(Object.keys(pool), ctx.priority, unitData);
      const minPop = ctx.minSquadPop || MIN_SQUAD_POP;

      // The game refuses squads below the minimum population. While any squad
      // is too small, drop the option with the lowest loot factor and split the
      // troops again between the remaining (better) options.
      let active = candidates.slice();
      let picks = [];
      while (active.length) {
        const bases = active.map(function (o) { return ctx.optionBases[o.id]; });
        picks = Core.assignSquads(Object.assign({}, pool), bases, order, unitData, ctx);
        const tooSmall = picks.some(function (squad) {
          return squad.carry > 0 && Core.squadPop(squad.counts, unitData) < minPop;
        });
        if (!tooSmall) break;
        active = active.slice(0, -1);
      }
      if (!active.length) { result.skipped = 'tooFew'; return result; }

      active.forEach(function (option, i) {
        const base = ctx.optionBases[option.id];
        const squad = picks[i];
        if (squad.carry <= 0) return;
        const duration = Core.durationForCarry(base, squad.carry);
        result.squads.push({
          villageId: village.id,
          optionId: option.id,
          counts: squad.counts,
          carry: squad.carry,
          loot: Math.floor(squad.carry * base.loot_factor),
          duration: duration,
          returnTime: ctx.now + Math.ceil(duration) * MS_PER_SECOND
        });
      });
      if (!result.squads.length) result.skipped = 'noTroops';
      return result;
    },

    buildPlan: function (villages, ctx) {
      const plan = {
        villagesRead: villages.length,
        villages: [], squads: [], batches: [],
        totals: { wood: 0, clay: 0, iron: 0, loot: 0 },
        lastReturn: null,
        skipped: { noTroops: 0, tooFew: 0, noRally: 0, noOptions: 0 },
        coordMissing: 0
      };
      villages.forEach(function (village) {
        const r = Core.planVillage(village, ctx);
        if (r.coordMissing) plan.coordMissing++;
        if (r.squads.length) {
          plan.villages.push(r);
          r.squads.forEach(function (s) {
            plan.squads.push(s);
            plan.totals.loot += s.loot;
            const split = Core.splitLoot(s.loot);
            plan.totals.wood += split.wood;
            plan.totals.clay += split.clay;
            plan.totals.iron += split.iron;
            if (plan.lastReturn === null || s.returnTime > plan.lastReturn) plan.lastReturn = s.returnTime;
          });
        } else if (r.skipped) {
          plan.skipped[r.skipped]++;
        }
      });
      plan.batches = Core.chunk(plan.squads, ctx.batchSize || BATCH_SIZE);
      return plan;
    },

    /**
     * Splits one squad's loot between wood, clay and iron, per squad, like the
     * game does. The three parts always add up to `loot`. Seen on ZZ1: 40 ->
     * 13/13/14 (the leftover goes to iron). A leftover of 2 is assumed to go
     * to clay and iron (not yet confirmed in the game).
     */
    splitLoot: function (loot) {
      const each = Math.floor(loot / 3);
      const rest = loot - each * 3;
      return { wood: each, clay: each + (rest === 2 ? 1 : 0), iron: each + (rest >= 1 ? 1 : 0) };
    },

    chunk: function (list, size) {
      const out = [];
      for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
      return out;
    },

    /** Payload entry for TribalWars.post('scavenge_api', send_squads). */
    toSquadRequest: function (squad, units) {
      const unitCounts = {};
      units.forEach(function (u) {
        if (u === NOBLE_UNIT) return;
        unitCounts[u] = squad.counts[u] || 0;
      });
      return {
        village_id: squad.villageId,
        candidate_squad: { unit_counts: unitCounts, carry_max: squad.carry },
        option_id: squad.optionId,
        use_premium: false
      };
    }
  };

  // ---------------------------------------------------------------------------
  // Game-data parsing (works on any HTML string / Document, never evals)
  // ---------------------------------------------------------------------------

  const Parser = {
    /** Index of the bracket closing the one at `start` (strings respected), or -1. */
    matchBracket: function (src, start) {
      let depth = 0;
      let quote = null;
      let escaped = false;
      for (let i = start; i < src.length; i++) {
        const ch = src.charAt(i);
        if (quote) {
          if (escaped) escaped = false;
          else if (ch === '\\') escaped = true;
          else if (ch === quote) quote = null;
          continue;
        }
        if (ch === '"') { quote = ch; continue; }
        if (ch === '{' || ch === '[') depth++;
        else if (ch === '}' || ch === ']') {
          depth--;
          if (depth === 0) return i;
        }
      }
      return -1;
    },

    /** Every outermost JSON object/array literal in `src`, from `start` on. */
    extractJsonLiterals: function (src, start) {
      const out = [];
      let i = start || 0;
      while (i < src.length) {
        const ch = src.charAt(i);
        if (ch === '{' || ch === '[') {
          const end = Parser.matchBracket(src, i);
          if (end !== -1) {
            try {
              out.push(JSON.parse(src.slice(i, end + 1)));
              i = end + 1;
              continue;
            } catch (e) { /* not JSON: look inside it */ }
          }
        }
        i++;
      }
      return out;
    },

    /**
     * Finds and classifies the mass-scavenging data in the script that mentions
     * ScavengeMassScreen. Scans the WHOLE script (data may be declared before the call)
     * and looks inside nested objects; classifies by shape, never by position.
     */
    parseScreenScript: function (scriptText) {
      if (!scriptText || scriptText.indexOf('ScavengeMassScreen') === -1) return null;
      const literals = Parser.extractJsonLiterals(scriptText, 0);

      const found = { options: null, units: null, villages: [] };
      const seenVillages = {};
      const isOption = function (v) {
        return !!v && typeof v === 'object' &&
          (v.duration_exponent !== undefined || (v.base && v.base.duration_exponent !== undefined));
      };
      const isVillage = function (v) {
        return !!v && typeof v === 'object' && v.village_id !== undefined;
      };
      const addVillage = function (v) {
        if (isVillage(v) && !seenVillages[v.village_id]) {
          seenVillages[v.village_id] = true;
          found.villages.push(v);
        }
      };
      const visit = function (value, depth) {
        if (!value || typeof value !== 'object' || depth > MAX_DATA_DEPTH) return;
        if (Array.isArray(value)) {
          if (value.length && isVillage(value[0])) value.forEach(addVillage);
          else value.forEach(function (x) { visit(x, depth + 1); });
          return;
        }
        if (isVillage(value)) { addVillage(value); return; }
        const values = Object.keys(value).map(function (k) { return value[k]; });
        if (!values.length) return;
        if (!found.options && values.every(isOption)) { found.options = value; return; }
        if (!found.units && values.some(function (v) { return v && typeof v.carry === 'number'; })) {
          found.units = value;
          return;
        }
        if (isVillage(values[0])) { values.forEach(addVillage); return; }
        values.forEach(function (x) { visit(x, depth + 1); });
      };
      literals.forEach(function (value) { visit(value, 0); });

      return (found.options || found.villages.length) ? found : null;
    },

    /** Reads everything we need from a parsed page Document. */
    parseDocument: function (doc) {
      let data = null;
      const scripts = doc.getElementsByTagName('script');
      for (let i = 0; i < scripts.length && !data; i++) {
        const text = scripts[i].textContent || '';
        if (text.indexOf('ScavengeMassScreen') !== -1) data = Parser.parseScreenScript(text);
      }
      if (!data) {
        // Only blame the bot check when the data is missing AND its dialog is on the page.
        if (Parser.isBotCheck(doc)) throw new UserError('errorBotCheck');
        return null;
      }
      const coordMap = Parser.coordMap(doc);
      return {
        optionBases: Parser.optionBases(data.options),
        optionNames: Parser.optionNames(data.options),
        unitsCfg: data.units || null,
        villages: data.villages.map(function (raw) { return Parser.normalizeVillage(raw, coordMap); }),
        pageCount: Parser.pageCount(doc)
      };
    },

    /** True when the bot-protection challenge is shown (elements, not text in scripts). */
    isBotCheck: function (doc) {
      return !!(doc && doc.querySelector && doc.querySelector('#bot_check, #botprotection_quest'));
    },

    optionBases: function (options) {
      const out = {};
      if (!options) return out;
      Object.keys(options).forEach(function (key) {
        const o = options[key];
        const base = (o && o.base) || o;
        const id = Number(firstDefined(o && o.id, base && base.id, key));
        const lootFactor = Number(firstDefined(base && base.loot_factor, DEFAULT_LOOT_FACTORS[id]));
        if (base && base.duration_exponent !== undefined && lootFactor > 0) {
          out[id] = {
            loot_factor: lootFactor,
            duration_exponent: Number(base.duration_exponent),
            duration_initial_seconds: Number(base.duration_initial_seconds),
            duration_factor: Number(base.duration_factor)
          };
        }
      });
      return out;
    },

    optionNames: function (options) {
      const out = {};
      if (!options) return out;
      Object.keys(options).forEach(function (key) {
        const o = options[key];
        const id = Number(firstDefined(o && o.id, o && o.base && o.base.id, key));
        const name = firstDefined(o && o.name, o && o.base && o.base.name);
        if (typeof name === 'string' && name) out[id] = name;
      });
      return out;
    },

    normalizeVillage: function (raw, coordMap) {
      const id = Number(raw.village_id);
      const name = String(firstDefined(raw.village_name, raw.name, id));
      let coord = null;
      if (raw.coord) coord = Parser.coordFromText(String(raw.coord));
      if (!coord && raw.x !== undefined && raw.y !== undefined) coord = Number(raw.x) + '|' + Number(raw.y);
      if (!coord) coord = Parser.coordFromText(name);
      if (!coord && coordMap) coord = coordMap[id] || null;

      const optionsRaw = raw.options || {};
      const options = Object.keys(optionsRaw).map(function (key) {
        const o = optionsRaw[key] || {};
        const squad = o.scavenging_squad || null;
        return {
          id: Number(firstDefined(o.base_id, o.option_id, key)),
          locked: o.is_locked === true,
          running: !!squad,
          returnTime: squad ? toMs(firstDefined(squad.return_time, squad.returnTime)) : null
        };
      });

      return {
        id: id,
        name: name,
        coord: coord,
        hasRallyPoint: raw.has_rally_point !== false && raw.has_rally_point !== 0,
        carryFactor: Number(raw.unit_carry_factor) > 0 ? Number(raw.unit_carry_factor) : 1,
        home: raw.unit_counts_home || raw.units_home || {},
        options: options
      };
    },

    coordFromText: function (text) {
      const m = /(\d{1,3})\|(\d{1,3})/.exec(text || '');
      return m ? Number(m[1]) + '|' + Number(m[2]) : null;
    },

    /** village id -> "x|y", from the links of the page table. */
    coordMap: function (doc) {
      const map = {};
      const links = doc.querySelectorAll('a[href*="village="]');
      for (let i = 0; i < links.length; i++) {
        const m = /[?&]village=(\d+)/.exec(links[i].getAttribute('href') || '');
        if (!m || map[m[1]]) continue;
        let coord = Parser.coordFromText(links[i].textContent);
        if (!coord) {
          const row = links[i].closest ? links[i].closest('tr') : null;
          if (row) coord = Parser.coordFromText(row.textContent);
        }
        if (coord) map[m[1]] = coord;
      }
      return map;
    },

    /** Number of village pages (1 when there is no pagination). */
    pageCount: function (doc) {
      let maxPage = 0;
      const items = doc.querySelectorAll('.paged-nav-item');
      for (let i = 0; i < items.length; i++) {
        const el = items[i];
        const href = el.getAttribute('href') ||
          (el.querySelector('a') ? el.querySelector('a').getAttribute('href') : '') || '';
        const m = /[?&]page=(\d+)/.exec(href);
        if (m) maxPage = Math.max(maxPage, Number(m[1]));
      }
      return maxPage + 1;
    },

    /** Carry/costs per unit from the page config, interface.php data or defaults. */
    unitData: function (units, unitsCfg, interfaceData) {
      const out = {};
      units.forEach(function (u) {
        const def = DEFAULT_UNIT_DATA[u] || { carry: 0, pop: 1, wood: 0, stone: 0, iron: 0 };
        const cfg = (unitsCfg && unitsCfg[u]) || {};
        const itf = (interfaceData && interfaceData[u]) || {};
        out[u] = {
          carry: Number(firstDefined(cfg.carry, itf.carry, def.carry)) || 0,
          pop: Number(firstDefined(cfg.pop, itf.pop, def.pop)) || 0,
          wood: Number(firstDefined(cfg.wood, def.wood)) || 0,
          stone: Number(firstDefined(cfg.stone, cfg.clay, def.stone)) || 0,
          iron: Number(firstDefined(cfg.iron, def.iron)) || 0
        };
      });
      return out;
    }
  };

  function firstDefined() {
    for (let i = 0; i < arguments.length; i++) {
      if (arguments[i] !== undefined && arguments[i] !== null) return arguments[i];
    }
    return undefined;
  }

  /** Unix seconds or ms -> ms. */
  function toMs(value) {
    const n = Number(value);
    if (!n) return null;
    return n < EPOCH_MS_THRESHOLD ? n * MS_PER_SECOND : n;
  }

  function UserError(key, params) {
    this.key = key;
    this.params = params;
    this.message = key;
  }
  UserError.prototype = Object.create(Error.prototype);

  // Node (tests): export the pure parts and stop here.
  if (typeof module === 'object' && module && module.exports && typeof window === 'undefined') {
    module.exports = { Core: Core, Parser: Parser, I18N: I18N, detectLanguage: detectLanguage };
    return;
  }

  // ---------------------------------------------------------------------------
  // Browser-only from here on
  // ---------------------------------------------------------------------------

  const gameData = window.game_data;

  if (!gameData) {
    console.error(LOG_PREFIX, 'Tribal Wars page not detected.');
    return;
  }

  // Small DOM helpers (plain Web APIs, no jQuery).
  function removeById(id) {
    const el = document.getElementById(id);
    if (el) el.remove();
  }

  function textOf(id) {
    const el = document.getElementById(id);
    return el ? el.textContent : '';
  }

  function setVisible(el, visible) {
    if (el) el.style.display = visible ? '' : 'none';
  }

  // Re-running the script: tear the old panel down first.
  if (window.ScavengeCommander && typeof window.ScavengeCommander.destroy === 'function') {
    try { window.ScavengeCommander.destroy(); } catch (e) { console.warn(LOG_PREFIX, e); }
  }
  removeById(PANEL_ID);
  removeById(STYLE_ID);

  function isMassScavengeScreen() {
    const params = new URLSearchParams(window.location.search);
    const screen = gameData.screen || params.get('screen');
    const mode = gameData.mode || params.get('mode');
    return screen === 'place' && mode === 'scavenge_mass';
  }

  function massUrl(page) {
    let url = gameData.link_base_pure + 'place&mode=scavenge_mass';
    const group = new URLSearchParams(window.location.search).get('group');
    if (group !== null) url += '&group=' + encodeURIComponent(group);
    if (page !== undefined && page !== null) url += '&page=' + page;
    return url;
  }

  // ---------------------------------------------------------------------------
  // Storage
  // ---------------------------------------------------------------------------

  const Storage = {
    load: function () {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return null;
        const data = JSON.parse(raw);
        if (!data || data.version !== STORAGE_VERSION) return null;
        return data;
      } catch (e) {
        console.warn(LOG_PREFIX, 'Could not read settings', e);
        return null;
      }
    },
    save: function (data) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.assign({ version: STORAGE_VERSION }, data)));
      } catch (e) {
        console.warn(LOG_PREFIX, 'Could not save settings', e);
      }
    }
  };

  // ---------------------------------------------------------------------------
  // Request queue: every game request goes through here (>= 200 ms apart)
  // ---------------------------------------------------------------------------

  const RequestQueue = (function () {
    let chain = Promise.resolve();
    let lastStart = 0;
    function wait(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
    return {
      /** Runs `task` (returns a Promise) after the previous one, keeping the minimum gap. */
      run: function (task) {
        const p = chain.then(function () {
          const delay = lastStart + MIN_REQUEST_GAP_MS - Date.now();
          return (delay > 0 ? wait(delay) : Promise.resolve()).then(function () {
            lastStart = Date.now();
            return task();
          });
        });
        chain = p.catch(function () { /* keep the queue alive */ });
        return p;
      }
    };
  })();

  /** GET a same-origin URL and resolve with the response text. */
  function fetchText(url) {
    return window.fetch(url, { credentials: 'same-origin' }).then(function (res) {
      if (!res.ok) throw new Error(url + ': HTTP ' + res.status);
      return res.text();
    });
  }

  function fetchUnitInfo() {
    return fetchText('/interface.php?func=get_unit_info').then(function (text) {
      const xml = new DOMParser().parseFromString(text, 'text/xml');
      const config = xml.querySelector('config');
      if (!config) throw new Error('unit info: no <config> element');
      const out = {};
      Array.prototype.forEach.call(config.children, function (unitEl) {
        const carryEl = unitEl.querySelector('carry');
        const popEl = unitEl.querySelector('pop');
        const carry = carryEl ? Number(carryEl.textContent) : NaN;
        if (!isNaN(carry)) {
          out[unitEl.nodeName] = { carry: carry };
          if (popEl && !isNaN(Number(popEl.textContent))) out[unitEl.nodeName].pop = Number(popEl.textContent);
        }
      });
      return out;
    });
  }

  function sendSquads(requests) {
    return new Promise(function (resolve, reject) {
      window.TribalWars.post('scavenge_api', { ajaxaction: 'send_squads' },
        { squad_requests: requests }, resolve, reject);
    });
  }

  // ---------------------------------------------------------------------------
  // Server clock
  // ---------------------------------------------------------------------------

  const Clock = {
    offsetMs: 0,
    init: function () {
      // Shift used only to DISPLAY times in the server's timezone.
      const dateText = textOf('serverDate');
      const timeText = textOf('serverTime');
      const d = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(dateText);
      const tm = /(\d{1,2}):(\d{2}):(\d{2})/.exec(timeText);
      if (d && tm) {
        const shown = Date.UTC(Number(d[3]), Number(d[2]) - 1, Number(d[1]),
          Number(tm[1]), Number(tm[2]), Number(tm[3]));
        Clock.offsetMs = Math.round((shown - Clock.now()) / TIMEZONE_STEP_MS) * TIMEZONE_STEP_MS;
      }
    },
    now: function () {
      if (window.Timing && typeof window.Timing.getCurrentServerTime === 'function') {
        const v = Number(window.Timing.getCurrentServerTime());
        if (v > EPOCH_MS_THRESHOLD) return v;
      }
      return Date.now();
    },
    format: function (ms) {
      const d = new Date(ms + Clock.offsetMs);
      return pad(d.getUTCDate()) + '/' + pad(d.getUTCMonth() + 1) + ' ' +
        pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds());
    },
    countdown: function (ms) {
      const total = Math.max(0, Math.floor(ms / MS_PER_SECOND));
      return Math.floor(total / SECONDS_PER_HOUR) + ':' +
        pad(Math.floor((total % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE)) + ':' + pad(total % SECONDS_PER_MINUTE);
    }
  };

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  // ---------------------------------------------------------------------------
  // Alerts (inform only: countdown, banner, tab title — never game actions)
  // ---------------------------------------------------------------------------

  const Alerts = {
    returns: [], // { key, villageName, coord, optionId, time, alerted }
    timerId: null,
    originalTitle: document.title,
    titleActive: false,

    setReturns: function (list) {
      const known = {};
      Alerts.returns.forEach(function (r) { known[r.key] = r.alerted; });
      const now = Clock.now();
      const seen = {};
      Alerts.returns = list.filter(function (r) {
        if (seen[r.key]) return false;
        seen[r.key] = true;
        return true;
      }).map(function (r) {
        r.alerted = known[r.key] !== undefined ? known[r.key] : r.time <= now;
        return r;
      }).sort(function (a, b) { return a.time - b.time; });
    },

    addReturns: function (list) {
      Alerts.setReturns(Alerts.returns.concat(list));
    },

    start: function () {
      Alerts.stop();
      Alerts.timerId = window.setInterval(Alerts.tick, TIMER_TICK_MS);
      Alerts.tick();
    },

    stop: function () {
      if (Alerts.timerId) window.clearInterval(Alerts.timerId);
      Alerts.timerId = null;
    },

    tick: function () {
      const now = Clock.now();
      let returned = 0;
      Alerts.returns.forEach(function (r) {
        if (!r.alerted && r.time <= now) { r.alerted = true; returned++; }
      });
      if (returned > 0) {
        Alerts.showTitle();
        App.showReturnBanner(returned);
      }
      App.renderTimer();
    },

    showTitle: function () {
      if (!Alerts.titleActive) Alerts.originalTitle = document.title;
      Alerts.titleActive = true;
      document.title = '(!) ' + t('titleAlert') + ' — ' + Alerts.originalTitle;
    },

    clearTitle: function () {
      if (Alerts.titleActive) document.title = Alerts.originalTitle;
      Alerts.titleActive = false;
    },

    destroy: function () {
      Alerts.stop();
      Alerts.clearTitle();
    }
  };

  // ---------------------------------------------------------------------------
  // App state + UI
  // ---------------------------------------------------------------------------

  function esc(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmtNum(n) {
    try { return Number(n).toLocaleString(currentLang); } catch (e) { return String(n); }
  }

  /** Village name, plus its coordinate when the name does not already show it. */
  function villageLabel(name, coord) {
    return esc(name) + (coord && String(name).indexOf(coord) === -1 ? ' (' + esc(coord) + ')' : '');
  }

  /** Entry of the return timer for one running scavenge. */
  function returnEntry(villageId, villageName, coord, optionId, time) {
    return { key: villageId + '-' + optionId, villageName: villageName, coord: coord, optionId: optionId, time: time };
  }

  /** <option> list for a <select>: one per value, labels from i18n keys. */
  function optionsHtml(values, current, labelKeys) {
    return values.map(function (value, i) {
      return '<option value="' + esc(value) + '"' + (value === current ? ' selected' : '') + '>' + esc(t(labelKeys[i])) + '</option>';
    }).join('');
  }

  function splitHelpKey(split) {
    return split === 'loot' ? 'splitLootHelp' : 'splitTogetherHelp';
  }

  function scavengeUnits() {
    const all = Array.isArray(gameData.units) ? gameData.units : Object.keys(DEFAULT_UNIT_DATA);
    return all.filter(function (u) { return EXCLUDED_UNITS.indexOf(u) === -1; });
  }

  function defaultSettings(units) {
    const enabled = {};
    const reserve = {};
    units.forEach(function (u) { enabled[u] = u !== PALADIN_UNIT; reserve[u] = 0; });
    const options = {};
    OPTION_IDS.forEach(function (id) { options[id] = true; });
    return {
      seconds: presetSeconds('medium'),
      units: enabled,
      reserve: reserve,
      villageReserveText: '',
      neverKnight: true,
      options: options,
      priority: 'carry',
      split: 'together'
    };
  }

  // Saved values are untrusted (older versions, other worlds, hand edits):
  // only known keys are read, and a missing or invalid value keeps the default.
  const toBool = function (v) { return !!v; };
  const toCount = function (v) { return Math.max(0, Math.floor(Number(v) || 0)); };

  function mergeKnownKeys(target, saved, convert) {
    if (!saved) return;
    Object.keys(target).forEach(function (key) {
      if (saved[key] !== undefined) target[key] = convert(saved[key]);
    });
  }

  function oneOf(list, value, fallback) {
    return list.indexOf(value) !== -1 ? value : fallback;
  }

  function mergeSettings(base, saved) {
    const out = JSON.parse(JSON.stringify(base));
    if (!saved) return out;
    if (saved.seconds > 0) out.seconds = Number(saved.seconds);
    mergeKnownKeys(out.units, saved.units, toBool);
    mergeKnownKeys(out.reserve, saved.reserve, toCount);
    mergeKnownKeys(out.options, saved.options, toBool);
    if (typeof saved.villageReserveText === 'string') out.villageReserveText = saved.villageReserveText;
    if (saved.neverKnight !== undefined) out.neverKnight = !!saved.neverKnight;
    out.priority = oneOf(PRIORITIES, saved.priority, out.priority);
    out.split = oneOf(SPLIT_MODES, saved.split, out.split);
    return out;
  }

  const App = {
    root: null,

    /** First element of the panel that matches `selector`, or null. */
    find: function (selector) {
      return App.root ? App.root.querySelector(selector) : null;
    },

    findAll: function (selector) {
      return App.root ? Array.prototype.slice.call(App.root.querySelectorAll(selector)) : [];
    },

    setHtml: function (selector, html) {
      const el = App.find(selector);
      if (el) el.innerHTML = html;
      return el;
    },

    setText: function (selector, text) {
      const el = App.find(selector);
      if (el) el.textContent = text;
      return el;
    },

    show: function (selector, visible) {
      setVisible(App.find(selector), visible);
    },

    value: function (selector) {
      const el = App.find(selector);
      return el ? el.value : '';
    },

    state: {
      units: [],
      unitsCfg: null,
      interfaceUnits: null,
      unitInfoCache: null, // { world, time, data|null } saved with the settings
      optionNames: {},
      optionBases: {},
      settings: null,
      profiles: {},
      plan: null,
      planStale: false,
      batchStatus: [],
      batchSize: BATCH_SIZE,
      sendCooldown: false,
      sending: false,
      previewOpen: false,
      busy: false,
      progress: '',
      message: null, // { type: 'error'|'success'|'info', text }
      timerFromAllPages: false,
      iconBase: null
    },

    init: function () {
      const saved = Storage.load() || {};
      const s = App.state;
      currentLang = detectLanguage(saved.lang, gameData, window.location.hostname, browserLanguages());
      s.units = scavengeUnits();
      s.settings = mergeSettings(defaultSettings(s.units), saved.settings);
      s.profiles = saved.profiles && typeof saved.profiles === 'object' ? saved.profiles : {};
      const cache = saved.unitInfo;
      if (cache && cache.world === window.location.host && Date.now() - cache.time < UNIT_INFO_TTL_MS) {
        s.unitInfoCache = cache;
        s.interfaceUnits = cache.data || null;
      }
      s.iconBase = App.detectIconBase();

      Clock.init();

      // Initial data from the page already on screen (no request).
      try {
        const data = Parser.parseDocument(document);
        if (data) {
          s.optionNames = data.optionNames;
          s.optionBases = data.optionBases;
          s.unitsCfg = data.unitsCfg;
          Alerts.setReturns(App.collectReturns(data.villages));
        } else {
          s.message = { type: 'error', key: 'errorData' };
        }
      } catch (e) {
        App.handleError(e);
      }

      App.injectStyle();
      App.root = document.createElement('div');
      App.root.id = PANEL_ID;
      App.root.className = 'vis';
      const content = document.getElementById('content_value') || document.body;
      content.prepend(App.root);
      App.bindEvents();
      App.render();
      Alerts.start();
    },

    persist: function () {
      const s = App.state;
      Storage.save({ lang: currentLang, settings: s.settings, profiles: s.profiles, unitInfo: s.unitInfoCache });
    },

    detectIconBase: function () {
      const img = document.querySelector('img[src*="/unit/unit_"]');
      if (!img) return null;
      const m = /^(.*\/unit\/)unit_[a-z]+\.(png|webp|gif)/i.exec(img.getAttribute('src') || '');
      return m ? { base: m[1], ext: m[2] } : null;
    },

    unitLabel: function (unit) {
      const ib = App.state.iconBase;
      const icon = ib ? '<img src="' + esc(ib.base + 'unit_' + unit + '.' + ib.ext) + '" alt=""> ' : '';
      return icon + esc(unitName(unit));
    },

    /** Name in the panel language first, then the game's own name, then "Option N". */
    optionLabel: function (id) {
      const dict = I18N[currentLang] || I18N[FALLBACK_LANG];
      return (dict.optionNames && dict.optionNames[id]) || App.state.optionNames[id] || t('option', { n: id });
    },

    collectReturns: function (villages) {
      const out = [];
      villages.forEach(function (v) {
        v.options.forEach(function (o) {
          if (o.running && o.returnTime) out.push(returnEntry(v.id, v.name, v.coord, o.id, o.returnTime));
        });
      });
      return out;
    },

    // ----- rendering -------------------------------------------------------

    render: function () {
      const s = App.state;
      const langOptions = Object.keys(I18N).map(function (code) {
        return '<option value="' + esc(code) + '"' + (code === currentLang ? ' selected' : '') + '>' +
          esc(I18N[code].languageName) + '</option>';
      }).join('');

      App.root.innerHTML = (
        '<div class="sc-header">' +
          '<h3>' + esc(SCRIPT_NAME) + ' <small>v' + esc(VERSION) + '</small></h3>' +
          '<div class="sc-header-right">' +
            '<label>' + esc(t('language')) + ' <select class="sc-lang">' + langOptions + '</select></label> ' +
            '<a href="#" class="sc-close" title="' + esc(t('close')) + '">&times;</a>' +
          '</div>' +
        '</div>' +
        '<div class="sc-summary"></div>' +
        '<div class="sc-note">' + esc(t('manualNote')) + '</div>' +
        '<div class="sc-banner" style="display:none"></div>' +
        '<div class="sc-message"></div>' +
        '<div class="sc-grid">' +
          '<div class="sc-col">' + App.settingsHtml() + '</div>' +
          '<div class="sc-col">' + App.sideHtml() + '</div>' +
        '</div>' +
        '<div class="sc-actions">' +
          '<button type="button" class="btn sc-calc' + (s.busy ? ' btn-disabled' : '') + '">' + esc(t('calculate')) + '</button> ' +
          '<span class="sc-progress">' + esc(s.progress) + '</span>' +
        '</div>' +
        '<div class="sc-batches"></div>' +
        '<div class="sc-preview"></div>'
      );
      App.renderMessage();
      App.renderSummary();
      App.renderBatches();
      App.renderPreview();
      App.renderTimer();
      App.validateReserveText();
    },

    settingsHtml: function () {
      const st = App.state.settings;
      const presetBtn = function (key, label) {
        const active = st.seconds === presetSeconds(key) ? ' sc-active' : '';
        return '<button type="button" class="btn sc-preset' + active + '" data-preset="' + key + '">' + esc(t(label)) + '</button> ';
      };

      let html = '<table class="vis sc-table"><tr><th>' + esc(t('timeTitle')) + '</th></tr><tr><td>' +
        presetBtn('short', 'presetShort') + presetBtn('medium', 'presetMedium') + presetBtn('sleep', 'presetSleep') +
        '<label class="sc-inline">' + esc(t('customTime')) + ' <input type="text" class="sc-time" size="5" value="' +
        esc(Core.formatHhMm(st.seconds)) + '"></label>' +
        '<div class="sc-error sc-time-error" style="display:none">' + esc(t('invalidTime')) + '</div>' +
        App.minTimeHintHtml() +
        '</td></tr></table>';

      html += '<table class="vis sc-table"><tr><th colspan="3">' + esc(t('unitsTitle')) + ' ' +
        '<span class="sc-profiles">' +
        [['attack', 'profileAttack'], ['defense', 'profileDefense'], ['all', 'profileAll']].map(function (pr) {
          return '<button type="button" class="btn sc-troop-profile" data-profile="' + pr[0] + '">' + esc(t(pr[1])) + '</button>';
        }).join(' ') +
        '</span></th></tr>' +
        '<tr><th>' + esc(t('unit')) + '</th><th>' + esc(t('use')) + '</th><th title="' + esc(t('globalReserveHelp')) + '">' + esc(t('globalReserve')) + '</th></tr>';
      App.state.units.forEach(function (u) {
        html += '<tr><td class="sc-unit">' + App.unitLabel(u) + '</td>' +
          '<td class="sc-center"><input type="checkbox" class="sc-unit-enabled" data-unit="' + esc(u) + '"' +
          (st.units[u] ? ' checked' : '') + '></td>' +
          '<td><input type="number" min="0" step="1" class="sc-reserve" data-unit="' + esc(u) + '" value="' +
          esc(st.reserve[u] || 0) + '"></td></tr>';
      });
      html += '<tr><td colspan="3">';
      if (App.state.units.indexOf(PALADIN_UNIT) !== -1) {
        html += '<label><input type="checkbox" class="sc-never-knight"' + (st.neverKnight ? ' checked' : '') + '> ' +
          esc(t('neverKnight')) + '</label> ';
      }
      html += '<span class="sc-muted">' + esc(t('nobleNote')) + '</span></td></tr></table>';

      html += '<table class="vis sc-table"><tr><th>' + esc(t('optionsTitle')) + '</th></tr><tr><td>';
      OPTION_IDS.forEach(function (id) {
        html += '<label class="sc-inline"><input type="checkbox" class="sc-option" data-option="' + id + '"' +
          (st.options[id] ? ' checked' : '') + '> ' + esc(App.optionLabel(id)) + '</label>';
      });
      html += '</td></tr></table>';

      html += '<table class="vis sc-table"><tr><th>' + esc(t('splitTitle')) + '</th></tr><tr><td><select class="sc-split">' +
        optionsHtml(SPLIT_MODES, st.split, ['splitTogether', 'splitLoot']) +
        '</select><div class="sc-muted sc-split-help">' + esc(t(splitHelpKey(st.split))) + '</div></td></tr></table>';

      html += '<table class="vis sc-table"><tr><th>' + esc(t('priorityTitle')) + '</th></tr><tr><td><select class="sc-priority">' +
        optionsHtml(PRIORITIES, st.priority, ['priorityCarry', 'priorityCheap', 'priorityProportional']) +
        '</select></td></tr></table>';

      html += '<table class="vis sc-table"><tr><th>' + esc(t('villageReserveTitle')) + '</th></tr><tr><td>' +
        '<div class="sc-muted">' + esc(t('villageReserveHelp')) + '</div>' +
        '<textarea class="sc-village-reserve" rows="3">' + esc(st.villageReserveText) + '</textarea>' +
        '<div class="sc-error sc-reserve-error"></div>' +
        '</td></tr></table>';

      return html;
    },

    refreshMinTimeHint: function () {
      const html = App.minTimeHintHtml();
      const old = App.find('.sc-min-time');
      const anchor = old || App.find('.sc-time-error');
      if (!anchor) return;
      anchor.insertAdjacentHTML('afterend', html);
      if (old) old.remove();
    },

    minTimeHintHtml: function () {
      const min = Core.minDuration(App.state.optionBases, App.state.settings.options);
      if (min === null) return '';
      return '<div class="sc-muted sc-min-time">' + esc(t('minTimeHint', { min: Clock.countdown(min * MS_PER_SECOND) })) + '</div>';
    },

    sideHtml: function () {
      const s = App.state;
      const names = Object.keys(s.profiles).sort();
      const options = names.length
        ? names.map(function (n) { return '<option value="' + esc(n) + '">' + esc(n) + '</option>'; }).join('')
        : '<option value="">' + esc(t('noProfiles')) + '</option>';

      return '<table class="vis sc-table"><tr><th>' + esc(t('timerTitle')) + '</th></tr><tr><td class="sc-timer"></td></tr>' +
        '</table>' +

        '<table class="vis sc-table"><tr><th>' + esc(t('profilesTitle')) + '</th></tr><tr><td>' +
        '<input type="text" class="sc-profile-name" maxlength="' + PROFILE_NAME_MAX_LENGTH + '" placeholder="' + esc(t('profileName')) + '"> ' +
        '<button type="button" class="btn sc-profile-save">' + esc(t('save')) + '</button>' +
        '<div class="sc-profile-row"><select class="sc-profile-select">' + options + '</select> ' +
        '<button type="button" class="btn sc-profile-load' + (names.length ? '' : ' btn-disabled') + '">' + esc(t('load')) + '</button> ' +
        '<button type="button" class="btn sc-profile-delete' + (names.length ? '' : ' btn-disabled') + '">' + esc(t('delete')) + '</button></div>' +
        '</td></tr></table>';
    },

    renderMessage: function () {
      const m = App.state.message;
      const box = App.find('.sc-message');
      if (!box) return;
      if (!m) { box.textContent = ''; setVisible(box, false); return; }
      box.className = 'sc-message sc-message-' + m.type;
      box.textContent = t(m.key, m.params);
      setVisible(box, true);
    },

    setMessage: function (type, key, params) {
      App.state.message = key ? { type: type, key: key, params: params } : null;
      App.renderMessage();
    },

    renderSummary: function () {
      const plan = App.state.plan;
      if (!plan) { App.setHtml('.sc-summary', '<span class="sc-muted">' + esc(t('summaryEmpty')) + '</span>'); return; }
      const item = function (label, value, icon, noColon) {
        return '<span class="sc-sum-item">' + (icon ? '<span class="icon header ' + icon + '"></span> ' : '') +
          '<b>' + esc(label) + (noColon ? '' : ':') + '</b> ' + esc(value) + '</span>';
      };
      App.setHtml('.sc-summary',
        item(t('wood'), fmtNum(plan.totals.wood), 'wood') +
        item(t('clay'), fmtNum(plan.totals.clay), 'stone') +
        item(t('iron'), fmtNum(plan.totals.iron), 'iron') +
        item(t('lastReturn'), plan.lastReturn ? Clock.format(plan.lastReturn) : '—', null, true) +
        item(t('villages'), fmtNum(plan.villages.length)) +
        item(t('squads'), fmtNum(plan.squads.length)) +
        item(t('batches'), fmtNum(plan.batches.length))
      );
    },

    renderBatches: function () {
      const s = App.state;
      if (!s.plan || s.planStale) {
        App.setHtml('.sc-batches', s.planStale && !s.busy ? '<div class="sc-muted">' + esc(t('recalcNeeded')) + '</div>' : '');
        return;
      }
      const plan = s.plan;
      let html = '';
      if (!plan.villagesRead) {
        html += '<div class="sc-muted">' + esc(t('noVillages')) + '</div>';
      } else if (!plan.squads.length) {
        html += '<div class="sc-muted">' + esc(t('noSquads')) + '</div>';
      } else {
        const total = plan.batches.length;
        const statuses = plan.batches.map(function (b, i) { return s.batchStatus[i] || { state: 'pending' }; });
        const done = statuses.filter(function (st) { return st.state === 'sent'; }).length;
        const stopped = App.batchesStopped();
        const sendingIndex = statuses.findIndex(function (st) { return st.state === 'sending'; });
        const next = App.nextBatchIndex();
        const refused = statuses.reduce(function (sum, st) { return sum + (st.failed || 0); }, 0);

        html += '<h4>' + esc(t('batchesTitle')) + '</h4>';
        // test-only: begin
        if (s.batchSize !== BATCH_SIZE) {
          html += '<div class="sc-message sc-message-info">' + esc(t('testBatchSize', { n: s.batchSize })) + '</div>';
        }
        // test-only: end

        // Progress as plain text; role="status" lets screen readers announce it.
        html += '<div class="sc-batch-progress" role="status">' + esc(t('batchProgress', { done: done, total: total })) + '</div>';

        // One button: always the next pending batch. Each click sends one batch.
        if (stopped) {
          html += '<div class="sc-error">' + esc(t('batchStopped')) + '</div>';
        } else if (sendingIndex !== -1) {
          html += '<button type="button" class="btn btn-disabled sc-send" disabled>' +
            esc(t('batchSendingN', { n: sendingIndex + 1, total: total })) + '</button>';
        } else if (next === -1) {
          html += '<div class="sc-done">' + esc(t('allSent')) + '</div>';
        } else {
          const wait = s.sendCooldown;
          html += '<button type="button" class="btn sc-send' + (wait ? ' btn-disabled' : '') + '"' + (wait ? ' disabled' : '') + '>' +
            esc(t(plan.batches[next].length === 1 ? 'sendNextOne' : 'sendNext', { n: next + 1, total: total, count: plan.batches[next].length })) + '</button>';
        }
        if (refused) html += '<div class="sc-error">' + esc(t('squadsRefused', { n: refused })) + '</div>';
      }
      const skipped = plan.skipped;
      if (skipped.noTroops || skipped.tooFew || skipped.noRally || skipped.noOptions) {
        html += '<div class="sc-muted">' + esc(t('skipped', skipped)) + '</div>';
      }
      if (plan.coordMissing) html += '<div class="sc-error">' + esc(t('noCoord', { n: plan.coordMissing })) + '</div>';
      App.setHtml('.sc-batches', html);
    },

    renderPreview: function () {
      const s = App.state;
      if (!s.plan || s.planStale || !s.plan.squads.length) { App.setHtml('.sc-preview', ''); return; }
      let html = '<button type="button" class="btn sc-toggle-preview">' +
        esc(s.previewOpen ? t('hidePreview') : t('showPreview')) + '</button>';
      if (s.previewOpen) {
        // Scroll box with a sticky header: the panel stays short with many villages.
        // tabindex lets keyboard users scroll it.
        html += '<div class="sc-preview-scroll" tabindex="0" role="region" aria-label="' + esc(t('previewTitle')) + '">' +
          '<table class="vis sc-preview-table"><thead><tr><th>' + esc(t('village')) + '</th>';
        OPTION_IDS.forEach(function (id) { html += '<th>' + esc(App.optionLabel(id)) + '</th>'; });
        html += '<th>' + esc(t('carry')) + '</th><th>' + esc(t('loot')) + '</th><th>' + esc(t('returnAt')) + '</th></tr></thead><tbody>';
        s.plan.villages.forEach(function (r, rowIndex) {
          const v = r.village;
          const byOption = {};
          r.squads.forEach(function (sq) { byOption[sq.optionId] = sq; });
          let carry = 0;
          let loot = 0;
          let last = 0;
          html += '<tr class="' + (rowIndex % 2 ? 'row_b' : 'row_a') + '"><td>' + villageLabel(v.name, v.coord) + '</td>';
          OPTION_IDS.forEach(function (id) {
            const sq = byOption[id];
            const opt = v.options.find(function (o) { return o.id === id; });
            let cell = '—';
            if (sq) {
              carry += sq.carry;
              loot += sq.loot;
              last = Math.max(last, sq.returnTime);
              cell = Object.keys(sq.counts).map(function (u) {
                return App.unitLabel(u) + ': ' + esc(fmtNum(sq.counts[u]));
              }).join('<br>');
            } else if (opt && opt.locked) {
              cell = '<span class="sc-muted">' + esc(t('locked')) + '</span>';
            } else if (opt && opt.running) {
              cell = '<span class="sc-muted">' + esc(t('running')) +
                (opt.returnTime ? ' (' + esc(Clock.format(opt.returnTime)) + ')' : '') + '</span>';
            }
            html += '<td class="sc-cell">' + cell + '</td>';
          });
          html += '<td>' + esc(fmtNum(carry)) + '</td><td>' + esc(fmtNum(loot)) + '</td><td>' +
            esc(last ? Clock.format(last) : '—') + '</td></tr>';
        });
        html += '</tbody></table></div>';
      }
      App.setHtml('.sc-preview', html);
    },

    renderTimer: function () {
      const box = App.find('.sc-timer');
      if (!box) return;
      const now = Clock.now();
      const upcoming = Alerts.returns.filter(function (r) { return r.time > now; });
      if (!upcoming.length) {
        box.innerHTML = ('<span class="sc-muted">' + esc(t('noReturns')) + '</span>' +
          (App.state.timerFromAllPages ? '' : '<div class="sc-muted">' + esc(t('timerHint')) + '</div>'));
        return;
      }
      const label = function (r) {
        return villageLabel(r.villageName, r.coord) + ' — ' + esc(App.optionLabel(r.optionId));
      };
      const next = upcoming[0];
      let html = '<div class="sc-next"><b>' + esc(t('nextReturn')) + ':</b> ' + label(next) +
        '<div class="sc-countdown">' + esc(Clock.countdown(next.time - now)) + '</div>' +
        '<div class="sc-muted">' + esc(Clock.format(next.time)) + '</div></div>';
      html += '<ol class="sc-upcoming">';
      upcoming.slice(1, UPCOMING_LIST_SIZE + 1).forEach(function (r) {
        html += '<li>' + esc(Clock.countdown(r.time - now)) + ' — ' + label(r) + '</li>';
      });
      html += '</ol>';
      if (!App.state.timerFromAllPages) html += '<div class="sc-muted">' + esc(t('timerHint')) + '</div>';
      box.innerHTML = html;
    },

    showReturnBanner: function (count) {
      const banner = App.setHtml('.sc-banner',
        esc(t('returnedAlert', { n: count })) +
        ' <button type="button" class="btn sc-dismiss">' + esc(t('dismiss')) + '</button>'
      );
      setVisible(banner, true);
    },

    // ----- settings ---------------------------------------------------------

    invalidatePlan: function () {
      const s = App.state;
      if (s.plan && !s.planStale && !s.sending) {
        s.planStale = true;
        App.renderBatches();
        App.renderPreview();
      }
    },

    settingsChanged: function () {
      App.persist();
      App.invalidatePlan();
    },

    validateReserveText: function () {
      const st = App.state.settings;
      const parsed = Core.parseReserveRules(st.villageReserveText, App.state.units);
      const units = App.state.units.join(', ');
      const message = parsed.problems.map(function (pr) {
        if (pr.reason === 'unit') return t('reserveBadUnit', { line: pr.line, unit: pr.token, units: units });
        if (pr.reason === 'token') return t('reserveBadToken', { line: pr.line, token: pr.token });
        return t('reserveBadCoord', { line: pr.line });
      }).join('\n');
      setVisible(App.setText('.sc-reserve-error', message), !!message);
      return parsed;
    },

    applyTroopProfile: function (key) {
      const st = App.state.settings;
      const list = TROOP_PROFILES[key];
      App.state.units.forEach(function (u) {
        st.units[u] = list ? list.indexOf(u) !== -1 : u !== PALADIN_UNIT;
      });
      App.findAll('.sc-unit-enabled').forEach(function (box) {
        box.checked = !!st.units[box.dataset.unit];
      });
      App.settingsChanged();
    },

    setSeconds: function (seconds) {
      App.state.settings.seconds = seconds;
      const input = App.find('.sc-time');
      if (input) input.value = Core.formatHhMm(seconds);
      App.show('.sc-time-error', false);
      App.findAll('.sc-preset').forEach(function (btn) {
        btn.classList.toggle('sc-active', presetSeconds(btn.dataset.preset) === seconds);
      });
      App.settingsChanged();
    },

    // ----- actions ----------------------------------------------------------

    calculate: function () {
      const s = App.state;
      if (s.busy || s.sending) return;
      const seconds = Core.parseTime(App.value('.sc-time'));
      if (!seconds) { App.show('.sc-time-error', true); return; }
      s.settings.seconds = seconds;
      const reserve = App.validateReserveText();

      // Known minimum (from the page on screen): stop before any request.
      const knownMin = Core.minDuration(s.optionBases, s.settings.options);
      if (knownMin !== null && seconds < knownMin) {
        App.setMessage('error', 'timeTooShort', { min: Clock.countdown(knownMin * MS_PER_SECOND) });
        return;
      }

      s.busy = true;
      const calcBtn = App.find('.sc-calc');
      if (calcBtn) calcBtn.classList.add('btn-disabled');
      App.setMessage(null);
      // Hide the old plan (send button and preview) while the pages are read.
      // The preview stays open and shows the new plan when it is ready.
      App.invalidatePlan();

      App.loadAllPages().then(function (data) {
        return App.ensureUnitData(data.unitsCfg).then(function (unitData) {
          return { data: data, unitData: unitData };
        });
      }).then(function (res) {
        const data = res.data;
        if (Object.keys(data.optionNames).length) s.optionNames = data.optionNames;
        if (Object.keys(data.optionBases).length) s.optionBases = data.optionBases;
        const minSeconds = Core.minDuration(data.optionBases, s.settings.options);
        if (minSeconds !== null && s.settings.seconds < minSeconds) {
          throw new UserError('timeTooShort', { min: Clock.countdown(minSeconds * MS_PER_SECOND) });
        }
        const ctx = {
          units: s.units,
          unitData: res.unitData,
          enabledUnits: s.settings.units,
          globalReserve: s.settings.reserve,
          reserveRules: reserve.rules,
          neverKnight: s.settings.neverKnight,
          enabledOptions: s.settings.options,
          optionBases: data.optionBases,
          seconds: s.settings.seconds,
          priority: s.settings.priority,
          split: s.settings.split,
          batchSize: s.batchSize,
          now: Clock.now()
        };
        s.plan = Core.buildPlan(data.villages, ctx);
        s.planStale = false;
        s.batchStatus = s.plan.batches.map(function () { return { state: 'pending' }; });
        s.timerFromAllPages = true;
        Alerts.setReturns(App.collectReturns(data.villages));
        App.persist();
        // "Plan ready" only when there is something to send; otherwise the
        // reason is shown below the Calculate button.
        App.setMessage(s.plan.squads.length ? 'success' : null, s.plan.squads.length ? 'calcDone' : null);
      }).catch(function (err) {
        App.handleError(err);
      }).then(function () {
        s.busy = false;
        s.progress = '';
        const btn = App.find('.sc-calc');
        if (btn) btn.classList.remove('btn-disabled');
        App.setText('.sc-progress', '');
        App.renderSummary();
        App.renderBatches();
        App.renderPreview();
        App.renderTimer();
        App.refreshMinTimeHint();
      });
    },

    progress: function (text) {
      App.state.progress = text;
      App.setText('.sc-progress', text);
    },

    loadPage: function (page, total) {
      App.progress(t('loadingPage', { n: page + 1, total: total || '?' }));
      return RequestQueue.run(function () { return fetchText(massUrl(page)); }).then(function (html) {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const data = Parser.parseDocument(doc);
        if (!data) throw new UserError('errorData');
        return data;
      }, function (err) {
        console.error(LOG_PREFIX, err);
        throw new UserError('errorRequest', { n: page + 1 });
      });
    },

    loadAllPages: function () {
      return App.loadPage(0, null).then(function (first) {
        const total = first.pageCount;
        const merged = first;
        const seen = {};
        first.villages.forEach(function (v) { seen[v.id] = true; });
        let chain = Promise.resolve();
        for (let p = 1; p < total; p++) {
          chain = chain.then(function () {
            return App.loadPage(p, total).then(function (data) {
              data.villages.forEach(function (v) {
                if (!seen[v.id]) { seen[v.id] = true; merged.villages.push(v); }
              });
            });
          });
        }
        return chain.then(function () { return merged; });
      });
    },

    ensureUnitData: function (unitsCfg) {
      const s = App.state;
      const cfg = unitsCfg || s.unitsCfg;
      if (cfg) s.unitsCfg = cfg;
      const hasCarry = cfg && s.units.every(function (u) { return cfg[u] && typeof cfg[u].carry === 'number'; });
      // A recent attempt (successful or not) is reused: interface.php is
      // requested at most once per UNIT_INFO_TTL_MS for this world.
      if (hasCarry || s.interfaceUnits || s.unitInfoCache) {
        return Promise.resolve(Parser.unitData(s.units, cfg, s.interfaceUnits));
      }
      App.progress(t('loadingUnits'));
      const remember = function (data) {
        s.interfaceUnits = data;
        s.unitInfoCache = { world: window.location.host, time: Date.now(), data: data };
        App.persist();
      };
      return RequestQueue.run(fetchUnitInfo).then(function (info) {
        remember(info);
        return Parser.unitData(s.units, cfg, info);
      }, function (err) {
        console.warn(LOG_PREFIX, 'Using default unit data', err);
        remember(null);
        return Parser.unitData(s.units, cfg, null);
      });
    },

    /** True after a failed batch: the rest stay blocked until the next Calculate. */
    batchesStopped: function () {
      return App.state.batchStatus.some(function (st) { return st.state === 'failed' || st.state === 'blocked'; });
    },

    /** Index of the first batch still waiting to be sent, or -1. */
    nextBatchIndex: function () {
      const s = App.state;
      if (!s.plan) return -1;
      return s.plan.batches.findIndex(function (b, i) {
        return !s.batchStatus[i] || s.batchStatus[i].state === 'pending';
      });
    },

    /** Sends the next pending batch. Called only from a click on the send button. */
    sendNext: function () {
      const s = App.state;
      if (s.sendCooldown) return;
      if (App.batchesStopped()) return;
      const index = App.nextBatchIndex();
      if (index !== -1) App.sendBatch(index);
    },

    // test-only: begin
    /** Console-only test helper: smaller batches. Not saved; reloading the page resets it. */
    setBatchSize: function (n) {
      const size = Math.floor(Number(n));
      if (!(size >= 1 && size <= BATCH_SIZE)) {
        console.warn(LOG_PREFIX, 'Batch size must be between 1 and ' + BATCH_SIZE);
        return App.state.batchSize;
      }
      App.state.batchSize = size;
      App.invalidatePlan();
      App.renderBatches();
      console.info(LOG_PREFIX, 'Batch size set to ' + size + '. Click Calculate.');
      return size;
    },

    // test-only: end

    sendBatch: function (index) {
      const s = App.state;
      if (!s.plan || s.planStale || s.sending || s.busy) return;
      const status = s.batchStatus[index];
      if (!status || status.state !== 'pending') return;
      const batch = s.plan.batches[index];
      const requests = batch.map(function (sq) { return Core.toSquadRequest(sq, s.units); });

      s.sending = true;
      s.batchStatus[index] = { state: 'sending' };
      App.renderBatches();

      RequestQueue.run(function () { return sendSquads(requests); }).then(function (response) {
        const failedIds = App.failedSquads(response, batch);
        s.batchStatus[index] = { state: 'sent', failed: failedIds.length };
        const ok = batch.filter(function (sq, i) { return failedIds.indexOf(i) === -1; });
        Alerts.addReturns(ok.map(function (sq) {
          const r = s.plan.villages.find(function (pv) { return pv.village.id === sq.villageId; });
          const v = r ? r.village : { name: String(sq.villageId), coord: null };
          return returnEntry(sq.villageId, v.name, v.coord, sq.optionId, sq.returnTime);
        }));
      }).catch(function (err) {
        console.error(LOG_PREFIX, 'send_squads failed', err);
        s.batchStatus[index] = { state: 'failed' };
        s.batchStatus.forEach(function (st, i) {
          if (st.state === 'pending') s.batchStatus[i] = { state: 'blocked' };
        });
        App.setMessage('error', 'sendFailed');
      }).then(function () {
        s.sending = false;
        // Short pause before the button accepts the next click, so a
        // double-click does not send two batches. This timer only re-enables
        // the button: it never sends anything.
        s.sendCooldown = true;
        clearTimeout(App.cooldownTimer);
        App.cooldownTimer = setTimeout(function () {
          s.sendCooldown = false;
          App.renderBatches();
        }, SEND_COOLDOWN_MS);
        App.renderBatches();
        App.renderTimer();
      });
    },

    /** Indexes (within the batch) of squads the game reports as failed. */
    failedSquads: function (response, batch) {
      const list = response && (response.squad_responses || response.squads);
      if (!Array.isArray(list)) return [];
      const failed = [];
      list.forEach(function (r, i) {
        if (r && (r.success === false || r.error)) {
          let idx = i;
          if (r.village_id !== undefined) {
            const found = batch.findIndex(function (sq) {
              return sq.villageId === Number(r.village_id) &&
                (r.option_id === undefined || sq.optionId === Number(r.option_id));
            });
            if (found !== -1) idx = found;
          }
          failed.push(idx);
        }
      });
      return failed;
    },

    saveProfile: function () {
      const name = String(App.value('.sc-profile-name') || '').trim().slice(0, PROFILE_NAME_MAX_LENGTH);
      if (!name) { App.setMessage('error', 'profileNameRequired'); return; }
      App.readTimeInput();
      App.state.profiles[name] = JSON.parse(JSON.stringify(App.state.settings));
      App.persist();
      App.render();
      App.setMessage('success', 'profileSaved', { name: name });
    },

    loadProfile: function () {
      const name = App.value('.sc-profile-select');
      const profile = name && App.state.profiles[name];
      if (!profile) return;
      App.state.settings = mergeSettings(defaultSettings(App.state.units), profile);
      App.persist();
      App.invalidatePlan();
      App.render();
      App.setMessage('success', 'profileLoaded', { name: name });
    },

    deleteProfile: function () {
      const name = App.value('.sc-profile-select');
      if (!name || !App.state.profiles[name]) return;
      delete App.state.profiles[name];
      App.persist();
      App.render();
      App.setMessage('success', 'profileDeleted', { name: name });
    },

    readTimeInput: function () {
      const seconds = Core.parseTime(App.value('.sc-time'));
      if (seconds) App.state.settings.seconds = seconds;
      return seconds;
    },

    handleError: function (err) {
      if (err instanceof UserError) {
        App.setMessage('error', err.key, err.params);
      } else {
        console.error(LOG_PREFIX, err);
        if (App.root) App.setMessage('error', 'errorGeneric');
      }
      if (window.UI && typeof window.UI.ErrorMessage === 'function' && err instanceof UserError) {
        window.UI.ErrorMessage(t(err.key, err.params));
      }
    },

    // ----- events -----------------------------------------------------------

    bindEvents: function () {
      const root = App.root;
      // Event delegation: one listener per event type on the panel root. The
      // panel's inner HTML is re-rendered often, so handlers match by selector.
      const handlers = {};
      const on = function (events, selector, handler) {
        events.split(' ').forEach(function (type) {
          if (!handlers[type]) {
            handlers[type] = [];
            root.addEventListener(type, function (ev) {
              if (!(ev.target instanceof Element)) return;
              handlers[type].forEach(function (h) {
                const el = ev.target.closest(h.selector);
                if (!el || !root.contains(el)) return;
                try { h.handler.call(el, ev); } catch (e) { App.handleError(e); }
              });
            });
          }
          handlers[type].push({ selector: selector, handler: handler });
        });
      };

      // Any click on the panel counts as "seen": restore the tab title.
      root.addEventListener('click', function () {
        Alerts.clearTitle();
      });

      on('click', '.sc-close', function (ev) { ev.preventDefault(); destroy(); });
      on('change', '.sc-lang', function () {
        currentLang = I18N[this.value] ? this.value : FALLBACK_LANG;
        App.persist();
        App.render();
      });

      on('click', '.sc-preset', function () { App.setSeconds(presetSeconds(this.dataset.preset)); });
      on('change', '.sc-time', function () {
        const seconds = Core.parseTime(this.value);
        App.show('.sc-time-error', !seconds);
        if (seconds) App.setSeconds(seconds);
      });

      on('click', '.sc-troop-profile', function () { App.applyTroopProfile(this.dataset.profile); });
      on('change', '.sc-unit-enabled', function () {
        App.state.settings.units[this.dataset.unit] = this.checked;
        App.settingsChanged();
      });
      on('input change', '.sc-reserve', function () {
        App.state.settings.reserve[this.dataset.unit] = toCount(this.value);
        App.settingsChanged();
      });
      on('change', '.sc-never-knight', function () {
        App.state.settings.neverKnight = this.checked;
        App.settingsChanged();
      });
      on('change', '.sc-option', function () {
        App.state.settings.options[this.dataset.option] = this.checked;
        App.refreshMinTimeHint();
        App.settingsChanged();
      });
      on('change', '.sc-split', function () {
        if (SPLIT_MODES.indexOf(this.value) !== -1) App.state.settings.split = this.value;
        App.setText('.sc-split-help', t(splitHelpKey(App.state.settings.split)));
        App.settingsChanged();
      });
      on('change', '.sc-priority', function () {
        if (PRIORITIES.indexOf(this.value) !== -1) App.state.settings.priority = this.value;
        App.settingsChanged();
      });
      on('input', '.sc-village-reserve', function () {
        App.state.settings.villageReserveText = this.value;
        App.settingsChanged();
      });
      on('change', '.sc-village-reserve', function () { App.validateReserveText(); });

      on('click', '.sc-dismiss', function () {
        setVisible(App.setHtml('.sc-banner', ''), false);
        Alerts.clearTitle();
      });

      on('click', '.sc-profile-save', App.saveProfile);
      on('click', '.sc-profile-load', App.loadProfile);
      on('click', '.sc-profile-delete', App.deleteProfile);

      on('click', '.sc-calc', App.calculate);
      on('click', '.sc-send', App.sendNext);
      on('click', '.sc-toggle-preview', function () {
        App.state.previewOpen = !App.state.previewOpen;
        App.renderPreview();
      });
    },

    injectStyle: function () {
      const p = '#' + PANEL_ID;
      const css = [
        p + ' { margin: 0 0 10px; padding: 8px; box-sizing: border-box; }',
        p + ' .sc-header { display: flex; justify-content: space-between; align-items: center; }',
        p + ' .sc-header h3 { margin: 0; }',
        p + ' .sc-header small { font-weight: normal; opacity: .7; }',
        p + ' .sc-close { font-size: 20px; font-weight: bold; text-decoration: none; margin-left: 8px; }',
        p + ' .sc-summary { display: flex; flex-wrap: wrap; gap: 6px 16px; padding: 6px 8px; margin: 6px 0; background: #f4e4bc; color: #2b1d0e; border: 1px solid #c1a264; }',
        p + ' .sc-sum-item { white-space: nowrap; }',
        p + ' .sc-note { margin: 4px 0; font-style: italic; }',
        p + ' .sc-banner { padding: 6px 8px; margin: 6px 0; background: #fff3a8; color: #3d2b00; border: 1px solid #b89800; font-weight: bold; }',
        p + ' .sc-message { padding: 4px 8px; margin: 6px 0; border: 1px solid transparent; }',
        p + ' .sc-message-error { background: #f8d7d0; color: #7a1100; border-color: #c0392b; font-weight: bold; }',
        p + ' .sc-message-success { background: #dcefd2; color: #1e4d0f; border-color: #5a9a3a; }',
        p + ' .sc-message-info { background: #e3e8f8; color: #1c2a5c; border-color: #7a88c0; }',
        p + ' .sc-grid { display: flex; flex-wrap: wrap; gap: 10px; }',
        p + ' .sc-col { flex: 1 1 340px; min-width: 300px; }',
        p + ' .sc-table { width: 100%; margin-bottom: 8px; }',
        p + ' .sc-table input[type=number] { width: 70px; }',
        p + ' .sc-table textarea { width: 100%; box-sizing: border-box; font-family: monospace; }',
        p + ' .sc-unit img { vertical-align: middle; }',
        p + ' .sc-center { text-align: center; }',
        p + ' .sc-inline { display: inline-block; margin: 2px 10px 2px 0; }',
        p + ' .sc-profiles { float: right; font-weight: normal; }',
        p + ' .sc-profile-row { margin-top: 6px; }',
        p + ' .sc-active { box-shadow: inset 0 0 0 2px #603000; font-weight: bold; }',
        p + ' .sc-muted { opacity: .75; font-size: 90%; }',
        p + ' .sc-error { color: #d0342c; font-size: 90%; }',
        p + ' .sc-next { margin-bottom: 4px; }',
        p + ' .sc-countdown { font-size: 22px; font-weight: bold; font-family: monospace; }',
        p + ' .sc-upcoming { margin: 4px 0 0 18px; padding: 0; }',
        p + ' .sc-actions { margin: 8px 0; }',
        p + ' .sc-progress { margin-left: 8px; }',
        p + ' .sc-batch-progress { margin: 4px 0 8px; }',
        p + ' .sc-send { font-size: 110%; padding: 4px 12px; }',
        p + ' .sc-done { font-weight: bold; }',
        p + ' .sc-reserve-error { white-space: pre-line; }',
        p + ' .sc-preview { margin-top: 8px; }',
        p + ' .sc-preview-scroll { max-height: 400px; overflow: auto; margin-top: 6px; }',
        p + ' .sc-preview-table { width: 100%; }',
        p + ' .sc-preview-table thead th { position: sticky; top: 0; z-index: 1; }',
        p + ' .sc-preview-table td { vertical-align: top; }',
        p + ' .sc-cell img { width: 14px; height: 14px; vertical-align: middle; }'
      ].join('\n');
      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = css;
      (document.head || document.documentElement).appendChild(style);
    }
  };

  function destroy() {
    Alerts.destroy();
    clearTimeout(App.cooldownTimer);
    // Removing the root also drops its delegated listeners.
    if (App.root) App.root.remove();
    App.root = null;
    removeById(PANEL_ID);
    removeById(STYLE_ID);
    if (window.ScavengeCommander && window.ScavengeCommander.destroy === destroy) delete window.ScavengeCommander;
  }

  // ---------------------------------------------------------------------------
  // Init
  // ---------------------------------------------------------------------------

  if (!isMassScavengeScreen()) {
    const saved = Storage.load() || {};
    currentLang = detectLanguage(saved.lang, gameData, window.location.hostname, browserLanguages());
    if (window.UI && typeof window.UI.InfoMessage === 'function') window.UI.InfoMessage(t('redirecting'));
    window.location.href = massUrl();
    return;
  }

  /** Console helper: describes the data found on this page (shapes only, no values). */
  function debugInfo() {
    const script = Array.prototype.find.call(document.getElementsByTagName('script'), function (el) {
      return (el.textContent || '').indexOf('ScavengeMassScreen') !== -1;
    });
    const text = script ? script.textContent : '';
    // First keys of an object, comma separated (enough to recognise its shape).
    const keyList = function (obj) {
      return Object.keys(obj).slice(0, DEBUG_KEYS_SHOWN).join(',');
    };
    const isObject = function (v) { return !!v && typeof v === 'object'; };
    const describe = function (v) {
      if (Array.isArray(v)) {
        return 'array(' + v.length + ')' + (isObject(v[0]) ? ' of {' + keyList(v[0]) + '}' : '');
      }
      const first = v[Object.keys(v)[0]];
      return 'object{' + keyList(v) + '}' + (isObject(first) ? ' first={' + keyList(first) + '}' : '');
    };
    const parsed = Parser.parseScreenScript(text);
    return {
      scriptLength: text.length,
      markerAt: text.indexOf('ScavengeMassScreen'),
      literals: Parser.extractJsonLiterals(text, 0).map(describe),
      options: parsed && parsed.options ? Object.keys(parsed.options) : null,
      units: parsed && parsed.units ? Object.keys(parsed.units) : null,
      villages: parsed ? parsed.villages.length : null
    };
  }

  window.ScavengeCommander = {
    version: VERSION, destroy: destroy, debug: debugInfo, Core: Core, Parser: Parser,
    setBatchSize: App.setBatchSize // test-only
  };

  try {
    App.init();
  } catch (e) {
    console.error(LOG_PREFIX, e);
    if (window.UI && typeof window.UI.ErrorMessage === 'function') window.UI.ErrorMessage(t('errorGeneric'));
  }
})();
