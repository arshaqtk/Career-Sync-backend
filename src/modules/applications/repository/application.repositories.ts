import { QueryFilter, UpdateQuery } from "mongoose";
import { ApplicationModel } from "../models/application.model";
import {IApplication,IApplicationPopulated,} from "../types/applicatioModel.types";
import { FindByIdOptions, FindManyOptions,} from "./application.repository.types";

export const create = async (data: Partial<IApplication>): Promise<IApplication> => {
  return await ApplicationModel.create(data);
};

export const findById = async (
  options: FindByIdOptions
): Promise<IApplicationPopulated | null> => {
  const { id, populate, select } = options;

  let query: any = ApplicationModel.findById(id);

  // populate handling
  if (populate) {
    const normalizedPopulate =
      typeof populate === "string"
        ? [{ path: populate }]
        : Array.isArray(populate)
        ? populate.map((p) => (typeof p === "string" ? { path: p } : p))
        : [populate];

    query = query.populate(normalizedPopulate);
  }

  // select handling
  if (select) query = query.select(select);

  return query.lean().exec();
};

export const findOne = async (
  filter: QueryFilter<IApplication>
): Promise<IApplication | null> => {
  return await ApplicationModel.findOne(filter);
};

export const findMany = async (options: Record<string, any> = {}) => {
  const { filter = {}, sort, limit, skip, populate } = options;
  let query: any = ApplicationModel.find(filter);
  if (sort) query = query.sort(sort);
  if (skip) query = query.skip(skip);
  if (limit) query = query.limit(limit);

  if (populate) {
    const normalizedPopulate =
      typeof populate === "string"
        ? [{ path: populate }]
        : Array.isArray(populate)
        ? populate.map((p) => (typeof p === "string" ? { path: p } : p))
        : [populate];

    query = query.populate(normalizedPopulate);
  }
  return query.lean().exec();
};

export const update = async (
  id: string,
  data: UpdateQuery<IApplication>
): Promise<IApplication | null> => {
  return await ApplicationModel.findByIdAndUpdate(id, data, { new: true });
};

export const remove = async (id: string): Promise<void> => {
  await ApplicationModel.findByIdAndDelete(id);
};

export const countByQuery = async (query: QueryFilter<IApplication>) => {
  return ApplicationModel.countDocuments(query);
};
