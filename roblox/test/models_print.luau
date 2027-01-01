-- prints the sizes and places of all meshes, for models.js
local Models = require("../src/shared/Models")
for name, pieces in Models.ALL do
	for _, p in pieces do
		print(name, p.mesh, p.size[1], p.size[2], p.size[3], p.at[1], p.at[2], p.at[3])
	end
end
