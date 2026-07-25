declare global {
  namespace Express {
    interface Request {
      apiKey?: string;
      requestId: string;
    }
  }
}

export {};
