import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { askModel, modelStatus } from "./brujula.server";

export const getModels = createServerFn({ method: "GET" }).handler(async () => modelStatus());

export const sendQuestion = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ model: z.string().min(1).max(100), message: z.string().trim().min(1).max(2000) }).parse(d))
  .handler(async ({ data }) => askModel(data.model, data.message));
