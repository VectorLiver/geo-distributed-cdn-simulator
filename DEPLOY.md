# Deploying StreamEdge CDN Simulator to Render

This document provides step-by-step instructions for deploying the StreamEdge CDN Simulator to Render using the included Blueprint configuration.

## Prerequisites

- A GitHub account with this repository pushed to it
- A Render account (free tier works for testing)
- The repository must be public or connected to Render via GitHub integration

## Deployment Steps

### 1. Connect Repository to Render

1. Log in to your [Render Dashboard](https://dashboard.render.com)
2. Click **New** → **Blueprint**
3. Click **Connect GitHub** (if not already connected)
4. Select the repository containing this project
5. Render will automatically detect the `render.yaml` file

### 2. Review Blueprint Configuration

Render will display the services defined in `render.yaml`:

- **origin-server** - Content origin server (port 3000)
- **edge-node-delhi** - Delhi edge node (port 3001)
- **edge-node-bangalore** - Bangalore edge node (port 3002)
- **edge-node-mumbai** - Mumbai edge node (port 3003)
- **router** - Geo-routing service (port 3004)
- **metrics-dashboard** - React dashboard (static site)

Review the environment variables and service names. You can customize:
- Service names (if you want different URLs)
- Environment variables (if you have custom domains)
- Plan types (free vs paid)

### 3. Deploy

1. Click **Apply** to start the deployment
2. Render will build and deploy all 6 services in parallel
3. Monitor the deployment progress in the Render dashboard

### 4. Post-Deployment Configuration

After deployment completes:

1. **Get your dashboard URL**: The metrics-dashboard service will have a URL like `https://metrics-dashboard.onrender.com`
2. **Update CORS origins** (if needed): If your dashboard URL differs from the one in `render.yaml`, update the `ALLOWED_ORIGINS` environment variable in each backend service to include your actual dashboard URL
3. **Test the deployment**: Open your dashboard URL and verify:
   - City dropdown shows all 9 cities
   - Selecting a city and show routes to the nearest edge node
   - Cache HIT/MISS behavior works
   - Outage simulation buttons work
   - Cache capacity controls work
   - Request log shows all 9 columns

## Service URLs

After deployment, Render will assign URLs like:

- `https://origin-server.onrender.com`
- `https://edge-node-delhi.onrender.com`
- `https://edge-node-bangalore.onrender.com`
- `https://edge-node-mumbai.onrender.com`
- `https://router.onrender.com`
- `https://metrics-dashboard.onrender.com`

## Environment Variables

The blueprint configures the following environment variables automatically:

### Backend Services (origin-server, edge-node-*, router)
- `ALLOWED_ORIGINS`: Comma-separated list of allowed CORS origins
- `PORT`: Service port
- `NODE_ENV`: Set to `production` on Render

### Edge Nodes
- `NODE_ID`: Node identifier (delhi, bangalore, mumbai)
- `LOCATION`: Human-readable location
- `ORIGIN_URL`: Internal URL to origin server

### Router
- `DELHI_URL`: Internal URL to Delhi edge node
- `BANGALORE_URL`: Internal URL to Bangalore edge node
- `MUMBAI_URL`: Internal URL to Mumbai edge node

### Dashboard
- `VITE_ROUTER_URL`: Public URL to router service

## Internal Service Communication

Render provides internal service-to-service URLs using the pattern:
- `http://<service-name>:<port>`

This allows services to communicate without going through the public internet, improving performance and security.

## Troubleshooting

### Services fail to start
- Check the Render logs for each service
- Verify all environment variables are set correctly
- Ensure ports don't conflict (each service uses a unique port)

### CORS errors in browser
- Verify `ALLOWED_ORIGINS` includes your dashboard URL
- Check browser console for specific CORS error messages
- Ensure the dashboard is using the correct `VITE_ROUTER_URL`

### Health checks failing
- Verify `/health` endpoint exists on each service
- Check that services are actually running on the expected ports
- Review service logs for startup errors

### Routing not working
- Verify router can reach edge nodes via internal URLs
- Check health monitor logs in router service
- Test edge node `/health` endpoints directly

## Local Development

To run locally with the same configuration:

```bash
npm run dev
```

This starts all services on localhost with the ports defined in `package.json`.

## Cost

Using Render's free tier:
- All web services: Free (with spin-up/down on inactivity)
- Static site: Free
- Total cost: $0/month

Note: Free tier services spin down after 15 minutes of inactivity and take ~30 seconds to wake up. For always-on services, upgrade to a paid plan.

## Updates

To update the deployment:
1. Push changes to GitHub
2. Render will automatically detect the commit
3. Services will rebuild and redeploy automatically

Or trigger a manual deploy from the Render dashboard.
