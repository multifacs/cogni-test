import rawWords from '../../static/words-en?raw';

/**
 * English lexicon (i18n, Фаза 3.1).
 *
 * Источник слов — статический файл static/words-en (строчные латинские
 * существительные, 3–9 букв, без «true»). Русские editions (990/1090 строк)
 * не имеют английских аналогов: у EN-банка одна версия. Метка версии несёт
 * префикс `en-`, по которому серверная валидация выбирает EN-банк.
 */
export const enLexiconVersion = 'en-2026-12-02.1';
export const EN_LEXICON_VERSION_PREFIX = 'en-';
export const enLexicon = rawWords.trim().split(/\r?\n/);
