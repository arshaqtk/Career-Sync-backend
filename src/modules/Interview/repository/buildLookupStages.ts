import type { PopulateOptions, PipelineStage } from "mongoose";
import { REF_COLLECTION_MAP } from "./refCollectionMap";


export const buildLookupStages = (populate?: PopulateOptions[]): PipelineStage[] => {
  if (!populate || populate.length === 0) return [];

    return populate.flatMap((p) => {
      const path = p.path as string;
      const from = REF_COLLECTION_MAP[path];

      if (!from) {
        throw new Error(
          `[Aggregation Populate Error] No collection mapping for: ${path}`
        );
      }

      // Build inner pipeline: optional $project for field selection
      const innerPipeline: PipelineStage[] = [];

      const select = typeof p.select === "string" ? p.select : "";
      if (select) {
        innerPipeline.push({
          $project: select.split(" ").reduce<Record<string, 1>>(
            (acc, key) => {
              acc[key] = 1;
              return acc;
            },
            { _id: 1 }
          ),
        } as PipelineStage);
      }

      // Handle nested populate (e.g., populate company inside jobId)
      const nestedPopulate = p.populate;
      if (nestedPopulate) {
        const rawArray = Array.isArray(nestedPopulate)
          ? nestedPopulate
          : [nestedPopulate];
        const nestedArray: PopulateOptions[] = rawArray.map((n) =>
          typeof n === "string" ? { path: n } : (n as PopulateOptions)
        );

        nestedArray.forEach((nested) => {
          const nestedPath = nested.path as string;
          const nestedFrom = REF_COLLECTION_MAP[nestedPath];
          if (!nestedFrom) {
            throw new Error(
              `[Aggregation Populate Error] No collection mapping for nested path: ${nestedPath}`
            );
          }

          const nestedSelect = typeof nested.select === "string" ? nested.select : "";
          const nestedProjectPipeline: PipelineStage[] = nestedSelect
            ? [
                {
                  $project: nestedSelect.split(" ").reduce<Record<string, 1>>(
                    (acc, key) => {
                      acc[key] = 1;
                      return acc;
                    },
                    { _id: 1 }
                  ),
                } as PipelineStage,
              ]
            : [];

          innerPipeline.push(
            {
              $lookup: {
                from: nestedFrom,
                localField: nestedPath,
                foreignField: "_id",
                as: nestedPath,
                pipeline: nestedProjectPipeline,
              },
            } as PipelineStage,
            {
              $unwind: {
                path: `$${nestedPath}`,
                preserveNullAndEmptyArrays: true,
              },
            } as PipelineStage
          );
        });
      }

      return [
        {
          $lookup: {
            from,
            localField: path,
            foreignField: "_id",
            as: path,
            pipeline: innerPipeline,
          },
        } as PipelineStage,
        {
          $unwind: {
            path: `$${path}`,
            preserveNullAndEmptyArrays: true,
          },
        } as PipelineStage,
      ];
    });
};

