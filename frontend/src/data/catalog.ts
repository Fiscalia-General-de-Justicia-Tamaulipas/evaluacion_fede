/**
 * Catálogo de cursos.
 *
 * Toda la interfaz se construye a partir de este archivo. Para publicar un curso
 * o un módulo nuevo basta con agregar una entrada; no es necesario tocar las vistas.
 *
 * Solo debe contener información real. Los temas del Módulo 1 se derivaron de los
 * reactivos de su evaluación: confírmalos contra el temario oficial.
 */

export type TopicIcon = 'landmark' | 'vote' | 'building' | 'scale' | 'calendar' | 'megaphone';

export type Topic = {
  title: string;
  icon: TopicIcon;
  description: string;
  /** Fundamento normativo que se muestra como etiqueta. */
  basis?: string;
};

export type Module = {
  id: string;
  number: number;
  title: string;
  summary: string;
  video: { src: string; title: string };
  topics: Topic[];
  evaluation: {
    /** Número de reactivos; la fuente de verdad es GET /questions. */
    questions: number;
    /** Si true, el módulo usa la API de evaluación del backend. */
    enabled: boolean;
  };
};

export type Course = {
  id: string;
  title: string;
  shortTitle: string;
  area: string;
  description: string;
  issuer: string;
  modality: string;
  /**
   * Foto de portada opcional (ruta en /public, p. ej. '/portadas/curso.jpg').
   * Si no hay, se usa la ilustración institucional.
   */
  cover?: string;
  modules: Module[];
  /** Requisitos para acreditar, en el orden en que se muestran. */
  requirements: string[];
};

export const catalog: Course[] = [
  {
    id: 'delitos-electorales',
    title: 'Delitos Electorales y su investigación en el contexto de los Procesos Electorales Locales',
    shortTitle: 'Delitos Electorales',
    area: 'Derecho electoral y constitucional',
    description:
      'Capacitación institucional sobre el marco constitucional y legal de los delitos electorales, las autoridades que intervienen en Tamaulipas y las etapas del proceso electoral.',
    issuer: 'Fiscalía Especializada en Delitos Electorales del Estado de Tamaulipas',
    modality: 'En línea · a tu ritmo',
    requirements: [
      'Registrar tu nombre completo como participante.',
      'Ver el video del módulo hasta el final.',
      'Responder todos los reactivos de la evaluación.',
    ],
    modules: [
      {
        id: 'modulo-1',
        number: 1,
        title: 'Nociones básicas de derecho electoral',
        summary:
          'Fundamentos constitucionales del sistema democrático, los derechos político-electorales y las autoridades responsables de organizar, juzgar e investigar en materia electoral.',
        video: { src: '/curso-modulo1.mp4', title: 'Nociones básicas de derecho electoral' },
        evaluation: { questions: 10, enabled: true },
        topics: [
          {
            title: 'Democracia como forma de gobierno',
            icon: 'landmark',
            description:
              'La soberanía popular y la elección de gobernantes mediante el voto universal, libre y secreto.',
            basis: 'CPEUM',
          },
          {
            title: 'Voto activo y voto pasivo',
            icon: 'vote',
            description:
              'El derecho a votar y a ser votado, la participación ciudadana y otros mecanismos como la consulta popular.',
            basis: 'CPEUM, art. 35',
          },
          {
            title: 'Autoridades electorales en Tamaulipas',
            icon: 'building',
            description:
              'Atribuciones del IETAM (organización), el TRIELTAM (medios de impugnación) y la FEDE (investigación de delitos).',
          },
          {
            title: 'Marco legal de los delitos electorales',
            icon: 'scale',
            description: 'La ley que tipifica los delitos electorales y su aplicación en el ámbito local.',
            basis: 'LGMDE',
          },
          {
            title: 'El proceso electoral y sus tipos',
            icon: 'calendar',
            description:
              'Conjunto de actos para renovar los poderes públicos; procesos ordinarios, extraordinarios y concurrentes.',
            basis: 'LGIPE',
          },
          {
            title: 'Precampaña, campaña y veda electoral',
            icon: 'megaphone',
            description:
              'Los periodos del proceso y las restricciones a la propaganda en los tres días previos a la jornada electoral.',
          },
        ],
      },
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
