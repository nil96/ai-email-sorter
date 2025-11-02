import { describe, test, expect, beforeEach } from 'vitest'
import { getEmailFetchLimit, getGmailQuery, EMAIL_CONFIG } from '../../../src/config/email.config.js'

describe('Email Configuration', () => {
  describe('getEmailFetchLimit', () => {
    test('returns a positive number', () => {
      const limit = getEmailFetchLimit()
      expect(typeof limit).toBe('number')
      expect(limit).toBeGreaterThan(0)
    })

    test('returns same value as EMAIL_CONFIG.MAX_EMAILS_PER_FETCH', () => {
      expect(getEmailFetchLimit()).toBe(EMAIL_CONFIG.MAX_EMAILS_PER_FETCH)
    })
  })

  describe('getGmailQuery', () => {
    test('returns a valid Gmail search query string', () => {
      const query = getGmailQuery()
      expect(query).toBeDefined()
      expect(typeof query).toBe('string')
      expect(query.length).toBeGreaterThan(0)
    })

    test('returns inbox query', () => {
      const query = getGmailQuery()
      expect(query).toBe('in:inbox')
    })

    test('returns same value as EMAIL_CONFIG.GMAIL_QUERY', () => {
      expect(getGmailQuery()).toBe(EMAIL_CONFIG.GMAIL_QUERY)
    })
  })

  describe('EMAIL_CONFIG constants', () => {
    test('has required configuration properties', () => {
      expect(EMAIL_CONFIG).toBeDefined()
      expect(EMAIL_CONFIG.MAX_EMAILS_PER_FETCH).toBeDefined()
      expect(EMAIL_CONFIG.GMAIL_QUERY).toBeDefined()
      expect(EMAIL_CONFIG.MAX_CONTENT_LENGTH).toBeDefined()
      expect(EMAIL_CONFIG.MAX_HTML_CONTENT_LENGTH).toBeDefined()
      expect(EMAIL_CONFIG.DELAY_BETWEEN_ACCOUNTS_MS).toBeDefined()
    })

    test('MAX_EMAILS_PER_FETCH is a positive number', () => {
      expect(typeof EMAIL_CONFIG.MAX_EMAILS_PER_FETCH).toBe('number')
      expect(EMAIL_CONFIG.MAX_EMAILS_PER_FETCH).toBeGreaterThan(0)
    })

    test('GMAIL_QUERY is a non-empty string', () => {
      expect(typeof EMAIL_CONFIG.GMAIL_QUERY).toBe('string')
      expect(EMAIL_CONFIG.GMAIL_QUERY.length).toBeGreaterThan(0)
      expect(EMAIL_CONFIG.GMAIL_QUERY).toBe('in:inbox')
    })

    test('content length limits are positive numbers', () => {
      expect(typeof EMAIL_CONFIG.MAX_CONTENT_LENGTH).toBe('number')
      expect(EMAIL_CONFIG.MAX_CONTENT_LENGTH).toBeGreaterThan(0)
      expect(typeof EMAIL_CONFIG.MAX_HTML_CONTENT_LENGTH).toBe('number')
      expect(EMAIL_CONFIG.MAX_HTML_CONTENT_LENGTH).toBeGreaterThan(0)
    })

    test('delay setting is a positive number', () => {
      expect(typeof EMAIL_CONFIG.DELAY_BETWEEN_ACCOUNTS_MS).toBe('number')
      expect(EMAIL_CONFIG.DELAY_BETWEEN_ACCOUNTS_MS).toBeGreaterThan(0)
    })
  })
})