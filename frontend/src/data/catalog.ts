/**
 * Catálogo de cursos.
 *
 * Toda la interfaz se construye a partir de este archivo. Para publicar un curso
 * o un módulo nuevo basta con agregar una entrada; no es necesario tocar las vistas.
 *
 * Solo debe contener información real. El temario sale del plan de estudios oficial
 * (studyPlan.ts) y los módulos corresponden a los `module_id` del backend 3.0.0.
 * El avance, los intentos y las calificaciones los calcula el backend.
 */
import { courseStudyPlan, type StudyPlanTopic } from './studyPlan';

export type { StudyPlanTopic } from './studyPlan';

/** Reglas de acreditación del backend 3.0.0 (se muestran en la interfaz). */
export const PASSING_SCORE = 70;
export const MAX_ATTEMPTS = 3;

export type SupportDocument = { title: string; url: string };

export type Module = {
  /** Identificador en la URL: /curso/:courseId/modulo/:id */
  id: string;
  /** `module_id` en la API. */
  apiId: number;
  number: number;
  title: string;
  summary: string;
  video: { src: string; title: string };
  topics: StudyPlanTopic[];
  /** Material de consulta del módulo (PDF en /public/docs). */
  documents: SupportDocument[];
};

export type Course = {
  id: string;
  title: string;
  shortTitle: string;
  area: string;
  description: string;
  issuer: string;
  modality: string;
  speaker?: { name: string; role: string };
  /** Foto de portada opcional (ruta en /public). Se muestra en escala de grises. */
  cover?: string;
  modules: Module[];
  /** Requisitos para acreditar, en el orden en que se muestran. */
  requirements: string[];
};

const documents: SupportDocument[] = [
  { title: 'Elecciones y democracia', url: '/docs/Elecciones y Democracia.pdf' },
  { title: 'Ley de Medios de Impugnación Electorales', url: '/docs/Ley de Medios de Impugnacion Electorales 29-mayo-2025-2.pdf' },
  { title: 'Ley Electoral del Estado de Tamaulipas', url: '/docs/Ley Electoral del Estado de Tamaulipas 29-mayo-2026-1-.pdf' },
  { title: 'Ley General en Materia de Delitos Electorales', url: '/docs/LGMDE_200521 (2).pdf' },
  { title: 'Constitución Política de los Estados Unidos Mexicanos', url: '/docs/CPEUM.pdf' },
  { title: 'Ley General de Partidos Políticos', url: '/docs/LGPP (1).pdf' },
  { title: 'Derecho Electoral Mexicano', url: '/docs/derecho electoral mexicano.pdf' },
  { title: 'Derecho Humano al Voto', url: '/docs/derecho humano al voto.pdf' },
];

/** «1. Introducción» → «Introducción» */
const plainTitle = (t: string) => t.replace(/^\d+\.\s*/, '');

const modules: Module[] = courseStudyPlan.map((plan, i) => ({
  id: `modulo-${i + 1}`,
  apiId: i + 1,
  number: i + 1,
  title: plan.title,
  summary: `${plan.topics.map((t) => plainTitle(t.title)).join(' · ')}.`,
  video: { src: `/curso-modulo${i + 1}.mp4`, title: plan.title },
  topics: plan.topics,
  // En el proyecto publicado, el material de consulta acompaña al Módulo 1.
  documents: i === 0 ? documents : [],
}));

export const catalog: Course[] = [
  {
    id: 'delitos-electorales',
    title: 'Delitos Electorales y su Investigación en el Sistema Electoral Mexicano',
    shortTitle: 'Delitos Electorales',
    area: 'Derecho electoral',
    description: 'Capacitación sobre el marco electoral, la investigación de delitos y la cultura de prevención.',
    issuer: 'Fiscalía Especializada en Delitos Electorales del Estado de Tamaulipas',
    modality: 'En línea · a tu ritmo',
    speaker: {
      name: 'Mtro. Francisco Ibarra Torres',
      role: 'Titular de la Unidad Especializada en la Investigación de Delitos Electorales de la Fiscalía Especializada en Delitos Electorales de Tamaulipas',
    },
    modules,
    requirements: [
      'Crear una cuenta y verificar el correo electrónico.',
      'Reproducir completo el video de cada módulo.',
      `Obtener al menos ${PASSING_SCORE} de 100 puntos en la evaluación de cada módulo (máximo ${MAX_ATTEMPTS} intentos).`,
      'Acreditar los módulos en orden.',
      'Responder la encuesta de satisfacción del curso. Al enviarla se emite la constancia con folio y código QR.',
    ],
  },
];

/**
 * Con un solo curso, el menú lleva directo a su temario y sus módulos.
 * Con dos o más, aparece la sección «Cursos» (/cursos) con búsqueda y filtro por área.
 */
export const singleCourse = catalog.length === 1;

/** Cursos agrupados por área, en el orden del catálogo. */
export function courseAreas(): { area: string; courses: Course[] }[] {
  const groups = new Map<string, Course[]>();
  for (const c of catalog) groups.set(c.area, [...(groups.get(c.area) ?? []), c]);
  return [...groups].map(([area, courses]) => ({ area, courses }));
}

export function findCourse(id: string): Course | undefined {
  return catalog.find((c) => c.id === id);
}

export function findModule(course: Course, moduleId: string): Module | undefined {
  return course.modules.find((m) => m.id === moduleId);
}

export const topicCount = (c: Course) => c.modules.reduce((t, m) => t + m.topics.length, 0);
export const documentCount = (c: Course) => c.modules.reduce((t, m) => t + m.documents.length, 0);
export { plainTitle };
