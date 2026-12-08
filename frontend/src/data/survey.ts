/**
 * Encuesta de satisfacción del curso.
 *
 * Se responde una vez por curso, después de acreditar todos los módulos, y es
 * requisito para emitir la constancia. Los reactivos son los mismos para todos
 * los cursos del catálogo.
 *
 * Los `id` viajan al backend como `question_id`: no deben cambiarse una vez
 * que existan respuestas guardadas. Si cambia la redacción o el número de
 * reactivos, suba SURVEY_VERSION para poder distinguir las respuestas.
 */

export const SURVEY_VERSION = 1;

export type SurveyScaleValue = 1 | 2 | 3 | 4 | 5;

/** Escala de valoración, en el orden en que se presenta. */
export const surveyScale: { value: SurveyScaleValue; label: string }[] = [
  { value: 5, label: 'Excelente' },
  { value: 4, label: 'Bueno' },
  { value: 3, label: 'Regular' },
  { value: 2, label: 'Deficiente' },
  { value: 1, label: 'Muy deficiente' },
];

export const scaleLabel = (value: SurveyScaleValue | undefined) => surveyScale.find((s) => s.value === value)?.label ?? '';

export type SurveyQuestion = { id: string; text: string };
export type SurveySection = { id: string; title: string; questions: SurveyQuestion[] };

export const surveySections: SurveySection[] = [
  {
    id: 'capacitador',
    title: 'Capacitador',
    questions: [
      { id: 'capacitador_dominio', text: 'Presenta dominio en los temas que expone.' },
      { id: 'capacitador_claridad', text: 'Brinda claridad en sus explicaciones.' },
      { id: 'capacitador_ejemplos', text: 'Utiliza ejemplos prácticos para mayor comprensión.' },
    ],
  },
  {
    id: 'contenido',
    title: 'Contenido',
    questions: [
      { id: 'contenido_programa', text: 'Se dio a conocer el programa de formación, objetivos y contenidos de los temas a tratar.' },
      { id: 'contenido_objetivos', text: 'Se cumplieron los objetivos del curso.' },
      { id: 'contenido_aplicacion', text: 'La aplicación en el trabajo de los conocimientos adquiridos durante el curso fue…' },
      { id: 'contenido_material', text: 'El material de consulta es…' },
      { id: 'contenido_duracion', text: 'La duración del curso fue…' },
    ],
  },
];

/** Reactivos en orden de presentación, con su sección y su posición dentro de ella. */
export const surveyQuestions = surveySections.flatMap((section) =>
  section.questions.map((question, i) => ({ ...question, section, position: i + 1 })),
);

/** «Observaciones adicionales»: texto libre y opcional. */
export const SURVEY_COMMENTS_MAX = 1000;
