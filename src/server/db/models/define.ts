import 'server-only'
import mongoose, { type Model, type Schema } from 'mongoose'

/** Hot reloading evaluates the module again, so the registered model has to be reused. */
export function defineModel<T>(name: string, schema: Schema<T>): Model<T> {
  return (mongoose.models[name] as Model<T> | undefined) ?? mongoose.model<T>(name, schema)
}
