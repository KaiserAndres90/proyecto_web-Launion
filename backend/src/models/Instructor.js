import mongoose from 'mongoose';

const instructorSchema = new mongoose.Schema(
  {
    nombre: {
      type: String,
      required: [true, 'El nombre es obligatorio'],
      trim: true,
    },
    cedula: {
      type: String,
      required: [true, 'La cédula es obligatoria'],
      trim: true,
      unique: true,
    },
    ensenanza: {
      type: String,
      required: [true, 'La enseñanza es obligatoria'],
      enum: ['carro', 'moto'],
    },
  },
  { timestamps: true }
);

instructorSchema.index({ nombre: 1 });

export default mongoose.model('Instructor', instructorSchema);
