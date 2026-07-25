export type FeatureFlag = {
  createdAt: Date;
  enabled: boolean;
  environment: string;
  key: string;
  rolloutPercentage: number;
  updatedAt: Date;
};

export type CreateFeatureFlag = Omit<FeatureFlag, "createdAt" | "updatedAt">;

export type UpdateFeatureFlag = {
  enabled?: boolean;
  rolloutPercentage?: number;
};
