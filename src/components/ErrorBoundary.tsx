import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Erro inesperado ao renderizar o jogo.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Vambola ErrorBoundary:', error, info);
  }

  handleResetAndReload = () => {
    try {
      window.localStorage.removeItem('vambola-save-v1');
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-6 text-slate-100">
        <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-slate-900 p-6 shadow-2xl">
          <h2 className="text-lg font-black text-white">Ops! Algo deu errado no Vambola</h2>
          <p className="mt-2 text-xs text-slate-400">
            Um dado antigo ou inconsistente no save local impediu a tela de carregar.
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-950 p-3 text-[11px] text-rose-300">
            {this.state.message}
          </pre>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="flex-1 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700"
            >
              Recarregar
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="flex-1 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
            >
              Limpar Save e Recuperar
            </button>
          </div>
        </div>
      </div>
    );
  }
}
