# Changelog

All notable changes to the IBGE MCP Server will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Internal

- **A guarda de cobertura (camada 1) passa a ser a do `@sbissoli/mcp-tool-tests` 0.3.0** (`problemasDeCobertura`,
  `problemasDeGravacao`). `tests/tool-coverage.test.ts` era cópia da do senado e tinha perdido uma checagem: caso
  gravado em `.json` E `.json.gz`. Agora a tem, como todo servidor que usa a peça. Só testes.

