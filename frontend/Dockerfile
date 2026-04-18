FROM node:22-alpine

WORKDIR /app

# Copy package files and install dependencies
COPY package*.json ./
# Using clean-install for consistency
RUN npm ci 

# Copy the rest of the code
COPY . .

# Expose the Vite dev port
EXPOSE 5173

# Run vite with the --host flag to allow external access
CMD ["npm", "run", "dev", "--", "--host"]