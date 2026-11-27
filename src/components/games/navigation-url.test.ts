import { describe, expect, test } from 'vitest';
import {
  defaultRailHardwareTab,
  parseDensity,
  parseInspectorTab,
  parsePlatformFilter,
  parsePlayingOnFilter,
  parseRailFilter,
  parseRailHardwareTab,
  parseSearchQuery,
  parseSelectedId,
  parseSortBy,
  railFiltersEqual,
  serializeRailFilter,
  serializeRailHardwareTab,
} from './navigation-url';

describe('navigation-url parsers and serializers', () => {
  test('parses and serializes all rail filter kinds cleanly', () => {
    expect(parseRailFilter({})).toEqual({ kind: 'all' });
    expect(parseRailFilter({ status: 'playing' })).toEqual({
      kind: 'status',
      status: 'playing',
    });
    expect(parseRailFilter({ status: 'DROPPED' })).toEqual({
      kind: 'status',
      status: 'dropped',
    });
    expect(parseRailFilter({ shelf: 'Deck Verified' })).toEqual({
      kind: 'shelf',
      shelf: 'Deck Verified',
    });
    expect(parseRailFilter({ category: 'playstation' })).toEqual({
      kind: 'platformCategory',
      category: 'PlayStation',
    });
    expect(parseRailFilter({ category: 'other' })).toEqual({
      kind: 'platformCategory',
      category: 'Other',
    });
    expect(parseRailFilter({ source: 'Emulation' })).toEqual({
      kind: 'playingOn',
      playingOn: 'Emulation',
    });
    // Legacy per-emulator URL params collapse cleanly into "Emulation"
    expect(parseRailFilter({ source: 'Emulation · PCSX2' })).toEqual({
      kind: 'playingOn',
      playingOn: 'Emulation',
    });

    // Invalid status falls back to all (or next valid rail key)
    expect(parseRailFilter({ status: 'nonexistent' })).toEqual({ kind: 'all' });
    expect(
      parseRailFilter({ status: 'nonexistent', shelf: '2026 Priorities' }),
    ).toEqual({ kind: 'shelf', shelf: '2026 Priorities' });

    // Duplicate query keys use the first value
    expect(parseRailFilter({ status: ['backlog', 'dropped'] })).toEqual({
      kind: 'status',
      status: 'backlog',
    });

    // Serialization clears mutually exclusive keys
    expect(serializeRailFilter({ kind: 'all' })).toEqual({
      status: undefined,
      shelf: undefined,
      category: undefined,
      source: undefined,
    });
    expect(serializeRailFilter({ kind: 'status', status: 'dropped' })).toEqual({
      status: 'dropped',
      shelf: undefined,
      category: undefined,
      source: undefined,
    });
    expect(
      serializeRailFilter({ kind: 'platformCategory', category: 'Mobile' }),
    ).toEqual({
      status: undefined,
      shelf: undefined,
      category: 'Mobile',
      source: undefined,
    });
  });

  test('handles rail hardware tab defaults and overrides', () => {
    const all = { kind: 'all' } as const;
    const steam = { kind: 'playingOn', playingOn: 'Steam' } as const;

    expect(defaultRailHardwareTab(all)).toBe('platforms');
    expect(defaultRailHardwareTab(steam)).toBe('playingOn');

    expect(parseRailHardwareTab({}, all)).toBe('platforms');
    expect(parseRailHardwareTab({}, steam)).toBe('playingOn');
    expect(parseRailHardwareTab({ railTab: 'playingOn' }, all)).toBe(
      'playingOn',
    );
    expect(parseRailHardwareTab({ railTab: 'platforms' }, steam)).toBe(
      'platforms',
    );

    expect(serializeRailHardwareTab('platforms', all)).toEqual({
      railTab: undefined,
    });
    expect(serializeRailHardwareTab('playingOn', all)).toEqual({
      railTab: 'playingOn',
    });
    expect(serializeRailHardwareTab('playingOn', steam)).toEqual({
      railTab: undefined,
    });
    expect(serializeRailHardwareTab('platforms', steam)).toEqual({
      railTab: 'platforms',
    });
  });

  test('parses toolbar platform and playing-on filters with conflict guards', () => {
    const all = { kind: 'all' } as const;
    const mobileCat = {
      kind: 'platformCategory',
      category: 'Mobile',
    } as const;
    const sourceFilter = { kind: 'playingOn', playingOn: 'Steam' } as const;

    expect(parsePlatformFilter({}, all)).toBe('all');
    expect(parsePlatformFilter({ platform: 'ps5' }, all)).toBe('PlayStation 5');
    expect(parsePlatformFilter({ platform: 'iOS' }, mobileCat)).toBe('iOS');
    // Mismatched platform vs platformCategory rail filter resets to all
    expect(parsePlatformFilter({ platform: 'PlayStation 5' }, mobileCat)).toBe(
      'all',
    );

    expect(parsePlayingOnFilter({}, all)).toBe('all');
    expect(parsePlayingOnFilter({ playingOn: 'gog' }, all)).toBe('GOG');
    // Toolbar playingOn is superseded when rail source filter is active
    expect(
      parsePlayingOnFilter({ playingOn: 'GOG' }, sourceFilter),
    ).toBe('all');
  });

  test('parses search, sort, density, selected game, and inspector tab safely', () => {
    expect(parseSearchQuery({})).toBe('');
    expect(parseSearchQuery({ q: 'Hollow ' })).toBe('Hollow ');

    expect(parseSortBy({})).toBe('updated');
    expect(parseSortBy({ sort: 'PLAYTIME' })).toBe('playtime');
    expect(parseSortBy({ sort: 'invalid' })).toBe('updated');

    expect(parseDensity({})).toBe('compact');
    expect(parseDensity({ density: 'comfortable' })).toBe('comfortable');
    expect(parseDensity({ density: 'huge' })).toBe('compact');

    expect(parseSelectedId({})).toBeNull();
    expect(parseSelectedId({ game: '  ' })).toBeNull();
    expect(parseSelectedId({ game: 'sample-hades2' })).toBe('sample-hades2');

    expect(parseInspectorTab({})).toBe('details');
    expect(parseInspectorTab({ tab: 'notes' })).toBe('notes');
    expect(parseInspectorTab({ tab: 'other' })).toBe('details');
  });

  test('railFiltersEqual compares values structurally', () => {
    expect(railFiltersEqual({ kind: 'all' }, { kind: 'all' })).toBe(true);
    expect(
      railFiltersEqual(
        { kind: 'status', status: 'playing' },
        { kind: 'status', status: 'playing' },
      ),
    ).toBe(true);
    expect(
      railFiltersEqual(
        { kind: 'status', status: 'playing' },
        { kind: 'status', status: 'dropped' },
      ),
    ).toBe(false);
    expect(
      railFiltersEqual(
        { kind: 'shelf', shelf: 'Deck Verified' },
        { kind: 'shelf', shelf: 'Deck Verified' },
      ),
    ).toBe(true);
  });
});
