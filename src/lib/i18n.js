/**
 * Internationalization (i18n) Helper
 * 
 * Loads locale files and provides translation functions.
 * Supports interpolation: t('key', { count: 5 }) -> "5 pages"
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCALES_DIR = path.join(__dirname, '..', 'locales');

// Cache loaded locales
const localeCache = new Map();

/**
 * Load a locale file
 * @param {string} locale - Locale code (e.g., 'en', 'de')
 * @returns {object} Locale data
 */
export function loadLocale(locale = 'en') {
  if (localeCache.has(locale)) {
    return localeCache.get(locale);
  }
  
  const localePath = path.join(LOCALES_DIR, `${locale}.json`);
  
  // Fall back to English if locale not found
  if (!fs.existsSync(localePath)) {
    console.warn(`Locale '${locale}' not found, falling back to 'en'`);
    return loadLocale('en');
  }
  
  try {
    const data = JSON.parse(fs.readFileSync(localePath, 'utf-8'));
    localeCache.set(locale, data);
    return data;
  } catch (err) {
    console.error(`Error loading locale '${locale}':`, err.message);
    if (locale !== 'en') {
      return loadLocale('en');
    }
    throw err;
  }
}

/**
 * Get nested value from object using dot notation
 * @param {object} obj - Object to traverse
 * @param {string} path - Dot-notation path (e.g., 'report.title')
 * @returns {*} Value at path or undefined
 */
function getNestedValue(obj, keyPath) {
  return keyPath.split('.').reduce((acc, part) => acc?.[part], obj);
}

/**
 * Interpolate variables in a string
 * @param {string} str - String with {variable} placeholders
 * @param {object} vars - Variables to interpolate
 * @returns {string} Interpolated string
 */
function interpolate(str, vars = {}) {
  if (typeof str !== 'string') return str;
  return str.replace(/\{(\w+)\}/g, (match, key) => {
    return vars.hasOwnProperty(key) ? vars[key] : match;
  });
}

/**
 * Create a translator function for a specific locale
 * @param {string} locale - Locale code
 * @returns {function} Translation function t(key, vars)
 */
export function createTranslator(locale = 'en') {
  const data = loadLocale(locale);
  
  /**
   * Translate a key
   * @param {string} key - Dot-notation key (e.g., 'report.title')
   * @param {object} vars - Variables to interpolate
   * @returns {string} Translated string
   */
  return function t(key, vars = {}) {
    const value = getNestedValue(data, key);
    
    if (value === undefined) {
      console.warn(`Translation key not found: '${key}'`);
      return key;
    }
    
    if (typeof value === 'string') {
      return interpolate(value, vars);
    }
    
    // Return arrays/objects as-is (for lists)
    return value;
  };
}

/**
 * Get list of available locales
 * @returns {string[]} Array of locale codes
 */
export function getAvailableLocales() {
  try {
    const files = fs.readdirSync(LOCALES_DIR);
    return files
      .filter(f => f.endsWith('.json'))
      .map(f => f.replace('.json', ''));
  } catch {
    return ['en'];
  }
}

/**
 * Get locale metadata
 * @param {string} locale - Locale code
 * @returns {object} Locale metadata (name, direction, etc.)
 */
export function getLocaleMeta(locale) {
  const data = loadLocale(locale);
  return data.meta || { locale, name: locale, direction: 'ltr' };
}
