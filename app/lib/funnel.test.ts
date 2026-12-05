import { describe, expect, it } from 'vitest';

import { ApiError } from '~/api/errors';

import {
  ALL_STAGES,
  availableMoves,
  describeStageError,
  gateMissingFromError,
  knownMissing,
  leadPatchFromForm,
  moveKind,
  validateStageForm,
  type Stage,
} from './funnel';

const targets = (stage: Stage | null) => availableMoves(stage).map((m) => `${m.kind}:${m.to}`);

describe('destinos que ofrece el embudo', () => {
  it('NUEVO: solo avanzar y descartar (no hay etapa anterior)', () => {
    expect(targets('NUEVO')).toEqual(['ADVANCE:CONTACTADO', 'DISCARD:DESCARTADO']);
  });

  it('etapas intermedias: siguiente, una atrás y descartar; nunca saltos', () => {
    expect(targets('CONTACTADO')).toEqual([
      'ADVANCE:CALIFICADO',
      'ROLLBACK:NUEVO',
      'DISCARD:DESCARTADO',
    ]);
    expect(targets('NEGOCIACION')).toEqual([
      'ADVANCE:APROBADO',
      'ROLLBACK:CALIFICADO',
      'DISCARD:DESCARTADO',
    ]);
  });

  it('APROBADO y DESCARTADO son finales: ningún destino; un cliente (sin etapa) tampoco', () => {
    expect(targets('APROBADO')).toEqual([]);
    expect(targets('DESCARTADO')).toEqual([]);
    expect(targets(null)).toEqual([]);
  });

  it('moveKind rechaza saltos, misma etapa y salir de una etapa final', () => {
    expect(moveKind('NUEVO', 'CALIFICADO')).toBeNull();
    expect(moveKind('CONTACTADO', 'CONTACTADO')).toBeNull();
    expect(moveKind('APROBADO', 'NEGOCIACION')).toBeNull();
    expect(moveKind('DESCARTADO', 'NUEVO')).toBeNull();
    expect(moveKind('NEGOCIACION', 'NUEVO')).toBeNull();
    expect(moveKind('CALIFICADO', 'NEGOCIACION')).toBe('ADVANCE');
    expect(moveKind('CALIFICADO', 'CONTACTADO')).toBe('ROLLBACK');
    expect(moveKind('CALIFICADO', 'DESCARTADO')).toBe('DISCARD');
  });

  it('todos los destinos ofrecidos son válidos para moveKind', () => {
    for (const from of ALL_STAGES) {
      for (const m of availableMoves(from)) expect(moveKind(from, m.to)).toBe(m.kind);
    }
  });
});

describe('compuertas de datos', () => {
  it('CALIFICADO pide los cuatro campos comerciales que estén vacíos', () => {
    expect(
      knownMissing('CALIFICADO', {
        department: 'Guatemala',
        municipality: '  ',
        businessType: null,
        estimatedVolume: 'Alto',
      }),
    ).toEqual(['municipality', 'businessType']);
  });

  it('NEGOCIACION pide vendedor (si falta) y siempre una nota de la propuesta', () => {
    expect(knownMissing('NEGOCIACION', { assignedTo: null })).toEqual(['assignedTo', 'note']);
    expect(knownMissing('NEGOCIACION', { assignedTo: 'u1' })).toEqual(['note']);
  });

  it('APROBADO / CONTACTADO no se deducen si el resumen no trae el dato', () => {
    expect(knownMissing('APROBADO', {})).toEqual([]);
    expect(knownMissing('CONTACTADO', {})).toEqual([]);
  });

  it('mapea el 422 MISSING_DATA_GATE a las claves conocidas e ignora las raras', () => {
    const error = new ApiError(422, 'MISSING_DATA_GATE', 'Faltan datos', {
      missing: ['activity', 'nit', 'otra-cosa'],
    });
    expect(gateMissingFromError(error)).toEqual(['activity', 'nit']);
    expect(gateMissingFromError(new ApiError(422, 'NOTE_REQUIRED', 'x'))).toBeNull();
    expect(gateMissingFromError(new Error('x'))).toBeNull();
  });

  it('describeStageError nombra lo que falta en español', () => {
    const gate = new ApiError(422, 'MISSING_DATA_GATE', 'Faltan datos', {
      missing: ['legalName', 'nit'],
    });
    expect(describeStageError(gate)).toBe('Faltan datos para avanzar: razón social, nit.');
    expect(describeStageError(new ApiError(422, 'NOTE_REQUIRED', 'x'))).toContain('nota');
    expect(describeStageError(new ApiError(422, 'DISCARD_REASON_REQUIRED', 'x'))).toContain('motivo');
    expect(describeStageError(new ApiError(422, 'STAGE_SKIP_NOT_ALLOWED', 'x'))).toContain(
      'etapa siguiente',
    );
    expect(describeStageError(new ApiError(404, 'LEAD_NOT_FOUND', 'x'))).toContain('No encontramos');
    expect(describeStageError(ApiError.network())).toContain('conexión');
  });
});

describe('formulario de movimiento', () => {
  it('retroceso: la nota es obligatoria', () => {
    expect(validateStageForm('ROLLBACK', [], { note: '   ' }).note).toMatch(/obligatorio/);
    expect(validateStageForm('ROLLBACK', [], { note: 'Pidió esperar' })).toEqual({});
  });

  it('descarte: motivo obligatorio y nota solo si el motivo es OTRO', () => {
    expect(validateStageForm('DISCARD', [], { discardReason: '' }).discardReason).toBeDefined();
    expect(validateStageForm('DISCARD', [], { discardReason: 'SIN_INTERES', discardNote: '' })).toEqual(
      {},
    );
    const otro = validateStageForm('DISCARD', [], { discardReason: 'OTRO', discardNote: ' ' });
    expect(otro.discardNote).toMatch(/Otro/);
    expect(validateStageForm('DISCARD', [], { discardReason: 'OTRO', discardNote: 'Cerró' })).toEqual(
      {},
    );
  });

  it('avance: exige cada dato que pidió la compuerta', () => {
    const missing = ['department', 'activity', 'note'] as const;
    const errors = validateStageForm('ADVANCE', missing, { activityType: 'LLAMADA' });
    expect(Object.keys(errors).sort()).toEqual(['activityNote', 'department', 'note']);
    expect(
      validateStageForm('ADVANCE', missing, {
        department: 'Petén',
        activityType: 'LLAMADA',
        activityNote: 'Habló con el dueño',
        note: 'Propuesta enviada',
      }),
    ).toEqual({});
  });

  it('leadPatchFromForm solo incluye campos del lead recortados', () => {
    expect(
      leadPatchFromForm(['nit', 'activity', 'note'], { nit: ' 1234-5 ', note: 'x' }),
    ).toEqual({ nit: '1234-5' });
  });
});
