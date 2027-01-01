{
  description = "Reusable GitHub workflows and actions for integration, automation and management";
  inputs = {
    devenv = {
      inputs = {
        flake-parts.follows = "flake-parts";
        git-hooks.follows = "git-hooks";
        nixpkgs.follows = "nixpkgs";
      };
      url = "github:cachix/devenv";
    };
    devlib = {
      inputs = {
        devenv.follows = "devenv";
        flake-parts.follows = "flake-parts";
        git-hooks.follows = "git-hooks";
        nixpkgs.follows = "nixpkgs";
        treefmt-nix.follows = "treefmt-nix";
      };
      url = "github:shikanime-labs/devlib";
    };
    flake-parts = {
      inputs.nixpkgs-lib.follows = "nixpkgs";
      url = "github:hercules-ci/flake-parts";
    };
    git-hooks = {
      inputs.nixpkgs.follows = "nixpkgs";
      url = "github:cachix/git-hooks.nix";
    };
    nixpkgs.url = "github:nixos/nixpkgs/nixpkgs-unstable";
    treefmt-nix = {
      inputs.nixpkgs.follows = "nixpkgs";
      url = "github:numtide/treefmt-nix";
    };
  };
  nixConfig = {
    extra-substituters = [
      "https://cachix.cachix.org"
      "https://devenv.cachix.org"
      "https://shikanime-labs.cachix.org"
      "https://nix-community.cachix.org"
    ];
    extra-trusted-public-keys = [
      "cachix.cachix.org-1:eWNHQldwUO7G2VkjpnjDbWwy4KQ/HNxht7H4SSoMckM="
      "devenv.cachix.org-1:w1cLUi8dv3hnoSPGAuibQv+f9TZLr6cv/Hm9XgU50cw="
      "shikanime-labs.cachix.org-1:ZaVsINKHNJYGzOvNLqwQn3siqkGiFmHyZB5ywqUqpcU="
      "nix-community.cachix.org-1:mB9FSh9qf2dCimDSUo8Zy7bkq5CX+/rkCWyvRCYg3Fs="
    ];
  };
  outputs =
    inputs@{
      devenv,
      devlib,
      flake-parts,
      git-hooks,
      treefmt-nix,
      ...
    }:
    flake-parts.lib.mkFlake { inherit inputs; } {
      imports = [
        devenv.flakeModule
        devlib.flakeModule
        git-hooks.flakeModule
        treefmt-nix.flakeModule
      ];
      perSystem = { config, pkgs, ... }: {
        checks.default = config.packages.default;
        devenv.shells.default.imports = [
          devlib.devenvModules.git
          devlib.devenvModules.javascript
          devlib.devenvModules.nix
          devlib.devenvModules.shell
        ];
        packages.default = pkgs.stdenvNoCC.mkDerivation (finalAttrs: {
          checkPhase = ''
            runHook preCheck
            pnpm test
            runHook postCheck
          '';
          doCheck = true;
          dontBuild = true;
          installPhase = ''
            runHook preInstall
            rm -r node_modules
            mkdir -p "$out/share"
            cp -r . "$out/share/actions"
            runHook postInstall
          '';
          nativeBuildInputs = [
            pkgs.nodejs
            pkgs.pnpm
            pkgs.pnpmConfigHook
          ];
          pname = "shikanime-actions";
          pnpmDeps = pkgs.fetchPnpmDeps {
            inherit (finalAttrs) pname src version;
            fetcherVersion = 5;
            hash = "sha256-OV1N5fAhiQ+ENVnMqgKUt/uY7ZAP7s9xfSO1OGYOdrQ=";
          };
          src = ./.;
          version = "0.0.0";
        });
      };
      systems = [
        "x86_64-linux"
        "aarch64-linux"
        "aarch64-darwin"
      ];
    };
}
