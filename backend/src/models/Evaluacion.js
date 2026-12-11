import mongoose from 'mongoose';

const respuestasSchema = new mongoose.Schema(
  {
    p1: { type: Number, min: 1, max: 5 },
    p2: { type: Number, min: 1, max: 5 },
    p3: { type: Number, min: 1, max: 5 },
    p4: { type: Number, min: 1, max: 5 },
    p5: { type: Number, min: 1, max: 5 },
  },
  { _id: false }
);

const evaluacionSchema = new mongoose.Schema(
  {
    instructor: {
      type: String,
      trim: true,
      maxlength: [150, 'El instructor no puede superar 150 caracteres'],
    },
    curso: {
      type: String,
      trim: true,
      maxlength: [150, 'El curso no puede superar 150 caracteres'],
    },
    calificacionTeoria: {
      type: Number,
      min: [1, 'La calificación mínima es 1'],
      max: [5, 'La calificación máxima es 5'],
    },
    calificacionPractica: {
      type: Number,
      min: [1, 'La calificación mínima es 1'],
      max: [5, 'La calificación máxima es 5'],
    },
    instructorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Instructor',
    },
    tipoEvaluacion: {
      type: String,
      enum: ['teorico', 'practico'],
    },
    respuestasInstructor: { type: respuestasSchema },
    teorico: { type: respuestasSchema },
    practico: { type: respuestasSchema },
    satisfaccionGeneral: { type: respuestasSchema },
    comentario: {
      type: String,
      trim: true,
      maxlength: [1000, 'El comentario no puede superar 1000 caracteres'],
      default: '',
    },
    estudianteId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Usuario',
      required: true,
    },
  },
  { timestamps: true }
);

evaluacionSchema.pre('validate', function () {
  const preguntas = ['p1', 'p2', 'p3', 'p4', 'p5'];
  const respuestasCompletas = (respuestas) =>
    respuestas && preguntas.every((pregunta) => Number.isInteger(respuestas[pregunta])
      && respuestas[pregunta] >= 1
      && respuestas[pregunta] <= 5);
  const respuestasInstructorCompletas = this.instructorId
    && ['teorico', 'practico'].includes(this.tipoEvaluacion)
    && respuestasCompletas(this.respuestasInstructor)
    && respuestasCompletas(this.satisfaccionGeneral);
  const respuestasAnterioresCompletas = ['teorico', 'practico', 'satisfaccionGeneral']
    .every((bloque) => respuestasCompletas(this[bloque]));
  const evaluacionAnteriorCompleta = Boolean(
    this.instructor
      && this.curso
      && this.calificacionTeoria >= 1
      && this.calificacionTeoria <= 5
      && this.calificacionPractica >= 1
      && this.calificacionPractica <= 5
  );

  if (!respuestasInstructorCompletas && !respuestasAnterioresCompletas && !evaluacionAnteriorCompleta) {
    this.invalidate('teorico', 'Debes responder todas las preguntas de la evaluación');
  }
});

evaluacionSchema.index({ estudianteId: 1, createdAt: -1 });

export default mongoose.model('Evaluacion', evaluacionSchema);
