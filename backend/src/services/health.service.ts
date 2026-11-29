export type DependencyCheck = () => Promise<boolean>;

export interface ProbeStatus {
  status: 'ok' | 'unavailable';
  checks?: Record<string, 'ok' | 'fail'>;
}

/**
 * Tracks application startup, readiness, and shutdown lifecycle.
 * Allows registering async dependency checks (e.g. PostgreSQL ping)
 * without coupling liveness (/healthz) to external services.
 */
export class HealthService {
  private started = false;
  private ready = false;
  private shuttingDown = false;
  private readonly dependencyChecks = new Map<string, DependencyCheck>();

  markStarted(): void {
    this.started = true;
    if (!this.shuttingDown) {
      this.ready = true;
    }
  }

  markShuttingDown(): void {
    this.shuttingDown = true;
    this.ready = false;
  }

  setReady(isReady: boolean): void {
    if (!this.shuttingDown) {
      this.ready = isReady;
    }
  }

  registerCheck(name: string, check: DependencyCheck): void {
    this.dependencyChecks.set(name, check);
  }

  isLivenessHealthy(): boolean {
    return true;
  }

  isStartupComplete(): boolean {
    return this.started;
  }

  async checkReadiness(): Promise<ProbeStatus> {
    if (!this.started || !this.ready || this.shuttingDown) {
      return { status: 'unavailable' };
    }

    const checks: Record<string, 'ok' | 'fail'> = {};
    let allHealthy = true;

    for (const [name, check] of this.dependencyChecks.entries()) {
      try {
        const ok = await check();
        checks[name] = ok ? 'ok' : 'fail';
        if (!ok) allHealthy = false;
      } catch {
        checks[name] = 'fail';
        allHealthy = false;
      }
    }

    return {
      status: allHealthy ? 'ok' : 'unavailable',
      ...(Object.keys(checks).length > 0 ? { checks } : {}),
    };
  }
}
