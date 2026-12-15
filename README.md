# QUBO Studio (`qubo-vis`)

An interactive educational web app for learning **QUBO (Quadratic Unconstrained Binary Optimization)**, **Ising spin equivalence**, **Quantum Annealing**, and **QAOA (Quantum Approximate Optimization Algorithm)** — running 100% client-side in the browser.

## Features
- **4 Guided Editorial Lessons** with collapsible math derivations and interactive intuition checks:
  1. Pairs & Graphs (Party Seating / Max-Cut)
  2. Constraints Without `"if"` (Live Penalty Weight $P$ Slider)
  3. Bits to Magnets (QUBO $\leftrightarrow$ Ising Spin Lattice)
  4. Quantum Solvers (QAOA Interference & Quantum Tunneling)
- **Synchronized 4-Lens Workbench**:
  - **Lens 1:** Interactive Problem Domain & Custom QUBO Graph Builder
  - **Lens 2:** Interactive $Q$ Matrix & Ising $(h, J)$ Heatmap + Live Polynomial
  - **Lens 3:** Complete $2^n$ Energy Landscape with QAOA Probability Overlay
  - **Lens 4:** Exact Browser QAOA ($p=1, 2$) Simulator, Simulated Annealing Trajectory, Tunneling vs. Thermal Explainer, and Python (`dimod`) Code Export

## Local Development

```bash
npm install
npm run dev
```

## Deploying to GitHub Pages (`tarlaun.github.io/qubo-vis`)

1. Push this repository to GitHub (e.g., `github.com/tarlaun/qubo-vis`) on the `main` branch.
2. In the GitHub repository **Settings → Pages**, set **Source** to **GitHub Actions**.
3. The included workflow (`.github/workflows/deploy.yml`) will automatically build and publish to `https://tarlaun.github.io/qubo-vis/`.
