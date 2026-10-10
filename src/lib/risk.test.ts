import { describe, expect, it } from 'vitest';
import { classifyRisk, findRiskColumn, parseRiskScore, summarizeRisk } from './risk';

describe('risk thresholds', () => {
  it('classifies at exact boundaries', () => {
    expect(classifyRisk(0.75)).toBe('high');
    expect(classifyRisk(0.7499)).toBe('medium');
    expect(classifyRisk(0.5)).toBe('medium');
    expect(classifyRisk(0.4999)).toBe('low');
    expect(classifyRisk(null)).toBe('invalid');
  });
  it('parses safely', () => {
    expect(parseRiskScore(' 0.8 ')).toBe(0.8);
    expect(parseRiskScore('')).toBeNull();
    expect(parseRiskScore('n/a')).toBeNull();
    expect(parseRiskScore('1.7')).toBeNull();
    expect(parseRiskScore('-0.1')).toBeNull();
    expect(parseRiskScore('0.5abc')).toBeNull();
  });
  it('finds the column case-insensitively', () => {
    expect(findRiskColumn(['id', 'Risk Score'])).toBe('Risk Score');
    expect(findRiskColumn(['id'])).toBeNull();
  });
  it('summarizes', () => {
    const s = summarizeRisk([{ r: '0.9' }, { r: '0.6' }, { r: '0.1' }, { r: 'x' }], 'r');
    expect([s.high, s.medium, s.low, s.invalid]).toEqual([1, 1, 1, 1]);
  });
});
