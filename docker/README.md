<!--
Licensed to the Apache Software Foundation (ASF) under one
or more contributor license agreements.  See the NOTICE file
distributed with this work for additional information
regarding copyright ownership.  The ASF licenses this file
to you under the Apache License, Version 2.0 (the
"License"); you may not use this file except in compliance
with the License.  You may obtain a copy of the License at

  http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing,
software distributed under the License is distributed on an
"AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
KIND, either express or implied.  See the License for the
specific language governing permissions and limitations
under the License.
-->

# Getting Started with Superset using Docker

Docker is an easy way to get started with Superset.

## Prerequisites

1. [Docker](https://www.docker.com/get-started)
2. [Docker Compose](https://docs.docker.com/compose/install/)

## Configuration

The `/app/pythonpath` folder is mounted from [`./docker/pythonpath_dev`](./pythonpath_dev)
which contains a base configuration [`./docker/pythonpath_dev/superset_config.py`](./pythonpath_dev/superset_config.py)
intended for use with local development.

This development configuration enables:

1. Alert reports and embedded Superset dashboards.
2. CORS for local frontend apps running on `localhost` or `127.0.0.1` at ports `3000` and `5173`.
3. Iframe embedding for local development.
4. Guest-token settings with a development-only default secret.

Do not use these defaults in production. Override the guest-token secret, CORS origins, cookie settings, and frame-embedding policy before deploying Superset outside a local development environment.

### Local overrides

In order to override configuration settings locally, simply make a copy of [`./docker/pythonpath_dev/superset_config_local.example`](./pythonpath_dev/superset_config_local.example)
into `./docker/pythonpath_dev/superset_config_docker.py` (git ignored) and fill in your overrides.

You can also create `./docker/.env-local` to override values from `./docker/.env` without modifying the shared defaults.

### Local packages

If you want to add Python packages in order to test things like databases locally, you can simply add a local requirements.txt (`./docker/requirements-local.txt`)
and rebuild your Docker stack.

Steps:

1. Create `./docker/requirements-local.txt`
2. Add your new packages
3. Rebuild docker compose
    1. `docker compose down -v`
    2. `docker compose up`

## Initializing Database

The database will initialize itself upon startup via the init container ([`superset-init`](./docker-init.sh)). This may take a minute.

## Normal Operation

To run the container, simply run: `docker compose up`

After waiting several minutes for Superset initialization to finish, you can open a browser and view [`http://localhost:8088`](http://localhost:8088)
to start your journey.

The local Docker stack also starts an nginx service on [`http://localhost`](http://localhost). Use the direct Superset port, `8088`, unless you specifically need to test nginx behavior.

## Embedded Dashboard Development

The Docker development config is ready for a local embedded-dashboard app. Browser API calls and iframe embedding are allowed from:

1. `http://localhost:3000`
2. `http://127.0.0.1:3000`
3. `http://localhost:5173`
4. `http://127.0.0.1:5173`

For local embedding, [`./docker/pythonpath_dev/superset_config.py`](./pythonpath_dev/superset_config.py) enables `EMBEDDED_SUPERSET`, CORS with credentials, iframe rendering, and guest-token JWT settings. If your app runs on a different host or port, add that origin in `EMBEDDED_DASHBOARD_FRONTEND_ORIGINS` or override it in `superset_config_docker.py`.

The default `GUEST_TOKEN_JWT_SECRET` is only for development. Set a unique value in `docker/.env-local` or `superset_config_docker.py` before sharing an environment with other users.

## Developing

While running, the container server will reload on modification of the Superset Python and JavaScript source code.
Don't forget to reload the page to take the new frontend into account though.

## Production

It is possible to run Superset in non-development mode by using [`docker-compose-non-dev.yml`](../docker-compose-non-dev.yml). This file excludes the volumes needed for development.

## Resource Constraints

If you are attempting to build on macOS and it exits with 137 you need to increase your Docker resources. See instructions [here](https://docs.docker.com/docker-for-mac/#advanced) (search for memory)
